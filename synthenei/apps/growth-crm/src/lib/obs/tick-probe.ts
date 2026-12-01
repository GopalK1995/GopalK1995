// Reads the queue and tick liveness signals from the database. Shared by /api/health and the tick alert.
// Every read tolerates an older database: a missing function is "skipped", any other failure is "error".
import type { Check, QueueCheck, TickCheck } from "./health";

type Rpc = PromiseLike<{ data: unknown; error: { message: string; code?: string } | null }>;
export type ProbeClient = {
  rpc(fn: string, args?: Record<string, unknown>): Rpc;
  from(t: string): { select(c: string): { order(col: string, o: { ascending: boolean }): { limit(n: number): PromiseLike<{ data: unknown; error: { message: string } | null }> } } };
};

const missingFn = (e: { message: string; code?: string }) => e.code === "PGRST202" || e.code === "42883" || /could not find the function|does not exist/i.test(e.message);

async function timed<T>(fn: () => Promise<T>): Promise<{ v?: T; err?: string; missing?: boolean; ms: number }> {
  const t = Date.now();
  try { return { v: await fn(), ms: Date.now() - t }; } catch (e) {
    const err = e instanceof Error ? e.message : "error";
    return { err, missing: (e as { missing?: boolean }).missing === true, ms: Date.now() - t };
  }
}
const fail = (e: { message: string; code?: string }): never => { throw Object.assign(new Error(e.message), { missing: missingFn(e) }); };

export async function probeQueues(client: ProbeClient): Promise<QueueCheck> {
  const q = await timed(async () => {
    const r = await client.rpc("queue_health");
    if (r.error) fail(r.error);
    return r.data as { oldest_age_s?: Record<string, number>; depth?: Record<string, number>; failed_1h?: number } | null;
  });
  if (q.missing) return { status: "skipped", detail: "queue stats not available yet", ms: q.ms };
  if (q.err || !q.v) return { status: "error", detail: "queue stats failed", ms: q.ms };
  return { status: "ok", ms: q.ms, oldest_message_age_s: q.v.oldest_age_s ?? {}, depth: q.v.depth ?? {}, failed_jobs_1h: q.v.failed_1h ?? null };
}

export async function probeTick(client: ProbeClient): Promise<TickCheck> {
  const h = await timed(async () => {
    const r = await client.rpc("tick_health");
    if (r.error) fail(r.error);
    return r.data as { configured?: boolean; last_call_age_s?: number | null; last_skip_reason?: string | null; last_skip_age_s?: number | null; last_job_run_age_s?: number | null } | null;
  });
  if (h.v) return { status: "ok", ms: h.ms, configured: h.v.configured, last_call_age_s: h.v.last_call_age_s ?? null, last_skip_reason: h.v.last_skip_reason ?? null, last_skip_age_s: h.v.last_skip_age_s ?? null, last_job_run_age_s: h.v.last_job_run_age_s ?? null };
  // Database without migration 0047: the newest job_runs row still shows whether anything has run lately.
  const j = await timed(async () => {
    const r = await client.from("job_runs").select("started_at").order("started_at", { ascending: false }).limit(1);
    if (r.error) throw new Error(r.error.message);
    return (r.data as { started_at: string }[] | null)?.[0]?.started_at ?? null;
  });
  const base: Check = h.missing ? { status: "skipped", detail: "tick stats not available yet" } : { status: "error", detail: "tick stats failed" };
  if (j.v === undefined) return { ...base, ms: h.ms };
  return { ...base, ms: h.ms, last_job_run_age_s: j.v === null ? null : Math.max(0, Math.round((Date.now() - Date.parse(j.v)) / 1000)) };
}
