import { describe, expect, it, vi } from "vitest";
import { summarize } from "../health";
import { probeQueues, probeTick, type ProbeClient } from "../tick-probe";
import { checkTickAndAlert } from "@/lib/jobs/tick-alert";

const okQ = { status: "ok" as const, oldest_message_age_s: {}, depth: {} };
const okTick = (o = {}) => ({ status: "ok" as const, configured: true, last_call_age_s: 5, last_job_run_age_s: 10, last_skip_reason: null, last_skip_age_s: null, ...o });
const logger = () => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn() });

describe("summarize with tick signals", () => {
  it("stays ok when healthy and when the tick check is skipped (old database)", () => {
    expect(summarize({ status: "ok" }, okQ, okTick()).status).toBe("ok");
    expect(summarize({ status: "ok" }, okQ, { status: "skipped" }).status).toBe("ok");
  });
  it("is degraded when the queue oldest message is older than 5 minutes, ignoring dead-letter queues", () => {
    expect(summarize({ status: "ok" }, { ...okQ, oldest_message_age_s: { notify: 301 } }, okTick()).status).toBe("degraded");
    expect(summarize({ status: "ok" }, { ...okQ, oldest_message_age_s: { notify_dlq: 99999 } }, okTick()).status).toBe("ok");
  });
  it("is degraded when messages wait and there has been no job run for 5 minutes, not when idle", () => {
    const busy = { ...okQ, depth: { events: 3 } };
    expect(summarize({ status: "ok" }, busy, okTick({ last_job_run_age_s: 400 })).tick?.problems).toContain("no_recent_job_runs");
    expect(summarize({ status: "ok" }, okQ, okTick({ last_job_run_age_s: 4000 })).status).toBe("ok");
  });
  it("is degraded on a recent skip row and when the tick has not been called for 5 minutes", () => {
    expect(summarize({ status: "ok" }, okQ, okTick({ last_skip_reason: "skipped_no_url", last_skip_age_s: 10 })).tick?.problems).toContain("skipped_no_url");
    expect(summarize({ status: "ok" }, okQ, okTick({ last_call_age_s: 900 })).tick?.problems).toContain("tick_not_calling");
  });
  it("is degraded on a failing queue probe and down on a db error", () => {
    expect(summarize({ status: "ok" }, { status: "error" }, okTick()).status).toBe("degraded");
    expect(summarize({ status: "error" }, okQ, okTick()).status).toBe("down");
  });
  it("old database: falls back to the job_runs read", () => {
    const busy = { ...okQ, depth: { events: 1 } };
    expect(summarize({ status: "ok" }, busy, { status: "skipped", last_job_run_age_s: 600 }).tick?.problems).toContain("no_recent_job_runs");
  });
});

type R = Record<string, { data?: unknown; error?: { message: string; code?: string } | null }>;
const client = (rpc: R, jobRun: string | null = null): ProbeClient => ({
  rpc: (fn: string) => Promise.resolve({ data: rpc[fn]?.data ?? null, error: rpc[fn]?.error ?? null }),
  from: () => ({ select: () => ({ order: () => ({ limit: () => Promise.resolve({ data: jobRun ? [{ started_at: jobRun }] : [], error: null }) }) }) }),
});
const missing = { message: "Could not find the function public.tick_health", code: "PGRST202" };

describe("probes", () => {
  it("a queue_health failure is an error, a missing function is skipped", async () => {
    expect((await probeQueues(client({ queue_health: { error: { message: "boom" } } }))).status).toBe("error");
    expect((await probeQueues(client({ queue_health: { error: missing } }))).status).toBe("skipped");
    expect((await probeQueues(client({ queue_health: { data: { oldest_age_s: { a: 1 }, depth: { a: 2 } } } }))).depth).toEqual({ a: 2 });
  });
  it("tick probe falls back to job_runs without migration 0047", async () => {
    const t = await probeTick(client({ tick_health: { error: missing } }, new Date(Date.now() - 120_000).toISOString()));
    expect(t.status).toBe("skipped");
    expect(t.last_job_run_age_s).toBeGreaterThanOrEqual(119);
  });
});

describe("checkTickAndAlert", () => {
  const unhealthy: R = { queue_health: { data: { oldest_age_s: { events: 900 }, depth: { events: 4 } } }, tick_health: { data: { configured: true, last_job_run_age_s: 900, last_call_age_s: 5 } } };
  const env = { ALERT_EMAIL: "owner@example.test", EMAIL_FROM: "x@example.test", RESEND_API_KEY: "re_x12345678" };
  it("does nothing when healthy", async () => {
    const send = { send: vi.fn() };
    expect(await checkTickAndAlert(client({ queue_health: { data: { oldest_age_s: {}, depth: {} } }, tick_health: { data: { configured: true, last_job_run_age_s: 3, last_call_age_s: 3 } } }), logger(), env, send)).toBe("healthy");
    expect(send.send).not.toHaveBeenCalled();
  });
  it("sends one email when the claim is won, none during cooldown", async () => {
    const send = { send: vi.fn(async () => ({ status: "sent" as const, providerId: "p" })) };
    expect(await checkTickAndAlert(client({ ...unhealthy, tick_alert_claim: { data: true } }), logger(), env, send)).toBe("sent");
    expect(send.send).toHaveBeenCalledTimes(1);
    expect(await checkTickAndAlert(client({ ...unhealthy, tick_alert_claim: { data: false } }), logger(), env, send)).toBe("cooldown");
    expect(send.send).toHaveBeenCalledTimes(1);
  });
  it("no recipient: sends nothing; claim function missing: sends nothing", async () => {
    const send = { send: vi.fn() };
    expect(await checkTickAndAlert(client(unhealthy), logger(), {}, send)).toBe("no_recipient");
    expect(await checkTickAndAlert(client({ ...unhealthy, tick_alert_claim: { error: missing } }), logger(), env, send)).toBe("no_claim_support");
    expect(send.send).not.toHaveBeenCalled();
  });
  it("reports not_sent when the sender only queued", async () => {
    const send = { send: vi.fn(async () => ({ status: "queued" as const })) };
    expect(await checkTickAndAlert(client({ ...unhealthy, tick_alert_claim: { data: true } }), logger(), env, send)).toBe("not_sent");
  });
});
