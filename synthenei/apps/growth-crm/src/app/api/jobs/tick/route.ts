// POST/GET /api/jobs/tick: drains the pgmq queues (BUILD-PLAN 1.6, CONTRACTS C8.2).
// Called by pg_cron through pg_net (JOBS_TICK_SECRET) and by Vercel Cron (CRON_SECRET, GET). Auth and 404/401 behaviour are unchanged.
// AUD-059: the drain now runs after the response (next/server after()), so the 5 s pg_net timeout no longer fires and the answer is
// 202 {accepted:true}. Callers that need the counts (ops console, manual checks) send `?wait=1` or header `x-tick-wait: 1` and get the
// old 200 body. The caller never needs the body: pg_net ignores it.
import { NextResponse, after } from "next/server";
import { serviceForSystem } from "@/lib/db/service-access";
import { loadEnv } from "@/lib/env";
import { tickAuthorized } from "@/lib/jobs/auth";
import { checkTickAndAlert } from "@/lib/jobs/tick-alert";
import { jobLogger, runTick } from "@/lib/jobs/tick";
import type { ProbeClient } from "@/lib/obs/tick-probe";
import { requestIdFrom } from "@/lib/obs/request-id";

export const runtime = "nodejs";
export const maxDuration = 300;
export const dynamic = "force-dynamic";

const headers = { "cache-control": "no-store" };

// One drain per server instance at a time. Other instances are protected by the pgmq visibility timeout.
let draining = false;

async function drainAndCheck(requestId: string) {
  const db = serviceForSystem("cron-tick");
  const log = jobLogger({ request_id: requestId });
  try {
    const r = await runTick(db, requestId);
    log.info("tick done", { processed: r.processed, failed: r.failed, dead: r.dead, ms: r.ms, stoppedBy: r.stoppedBy });
    return r;
  } finally {
    // The alert check must never break or delay the tick result.
    await checkTickAndAlert(db as unknown as ProbeClient, log).catch((e) => log.error("tick alert check failed", { error: e instanceof Error ? e.message.slice(0, 200) : "error" }));
  }
}

async function handle(req: Request): Promise<NextResponse> {
  const env = loadEnv();
  // Demo deployments have no database and no queues: the route does not exist there.
  if (env.demoMode || !env.supabaseConfigured || !env.serviceRoleKey) return NextResponse.json({ error: "not found" }, { status: 404, headers });
  if (!tickAuthorized(req.headers.get("authorization"), [env.jobsTickSecret, env.cronSecret])) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401, headers });
  }
  const requestId = requestIdFrom(req.headers);
  const wait = new URL(req.url).searchParams.get("wait") === "1" || req.headers.get("x-tick-wait") === "1";
  if (wait) {
    try {
      const r = await drainAndCheck(requestId);
      return NextResponse.json({ processed: r.processed, failed: r.failed, dead: r.dead, deferred: r.deferred, ms: r.ms, stoppedBy: r.stoppedBy, scheduled: r.scheduled }, { headers });
    } catch (e) {
      jobLogger({ request_id: requestId }).error("tick failed", { error: e instanceof Error ? e.message.slice(0, 200) : "error" });
      return NextResponse.json({ error: "tick failed" }, { status: 500, headers });
    }
  }
  if (draining) return NextResponse.json({ accepted: true, running: true }, { status: 202, headers });
  draining = true;
  after(async () => {
    try { await drainAndCheck(requestId); }
    catch (e) { jobLogger({ request_id: requestId }).error("tick failed", { error: e instanceof Error ? e.message.slice(0, 200) : "error" }); }
    finally { draining = false; }
  });
  return NextResponse.json({ accepted: true }, { status: 202, headers });
}

export const POST = handle;
export const GET = handle;
