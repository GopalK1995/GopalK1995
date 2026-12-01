import { beforeEach, describe, expect, it, vi } from "vitest";

const env = { demoMode: false, supabaseConfigured: true, serviceRoleKey: "svc", jobsTickSecret: "tick-secret-aaaaaaaaaaaaaaaa", cronSecret: "cron-secret-bbbbbbbbbbbbbbbb" };
const runTick = vi.fn();
const checkAlert = vi.fn(async () => "healthy");
const pending: Promise<unknown>[] = [];
const flush = async () => { await Promise.all(pending.splice(0)); };

vi.mock("next/server", async (orig) => ({ ...(await orig<typeof import("next/server")>()), after: (fn: () => Promise<unknown>) => { pending.push(fn()); } }));
vi.mock("@/lib/jobs/tick-alert", () => ({ checkTickAndAlert: (...a: unknown[]) => (checkAlert as (...x: unknown[]) => unknown)(...a) }));
vi.mock("@/lib/db/service-access", () => ({ serviceForSystem: () => ({}) }));
vi.mock("@/lib/env", () => ({ loadEnv: () => env }));
vi.mock("@/lib/jobs/tick", () => ({ runTick: (...a: unknown[]) => runTick(...a), jobLogger: () => ({ info() {}, warn() {}, error() {} }) }));

const OK = { processed: 3, failed: 1, dead: 0, deferred: 0, ms: 12, stoppedBy: "empty", scheduled: null };
const call = async (method: "POST" | "GET", auth?: string, query = "") => {
  const { POST, GET } = await import("@/app/api/jobs/tick/route");
  const req = new Request(`http://localhost/api/jobs/tick${query}`, { method, headers: auth ? { authorization: auth } : {} });
  return (method === "POST" ? POST : GET)(req);
};
const TICK = "Bearer tick-secret-aaaaaaaaaaaaaaaa";

beforeEach(async () => {
  await flush();
  runTick.mockReset();
  checkAlert.mockClear();
  runTick.mockResolvedValue(OK);
  Object.assign(env, { demoMode: false, supabaseConfigured: true, serviceRoleKey: "svc" });
});

describe("/api/jobs/tick", () => {
  it("exports the Node runtime and a 300 s maxDuration", async () => {
    const m = await import("@/app/api/jobs/tick/route");
    expect(m.runtime).toBe("nodejs");
    expect(m.maxDuration).toBe(300);
  }, 30_000); // first import now loads every job handler
  it("is 404 in demo mode and when Supabase is not configured", async () => {
    env.demoMode = true;
    expect((await call("POST", TICK)).status).toBe(404);
    Object.assign(env, { demoMode: false, supabaseConfigured: false });
    expect((await call("POST", TICK)).status).toBe(404);
    expect(runTick).not.toHaveBeenCalled();
  });
  it("is 401 without or with a wrong secret and does not run", async () => {
    expect((await call("POST")).status).toBe(401);
    expect((await call("POST", "Bearer nope")).status).toBe(401);
    expect(runTick).not.toHaveBeenCalled();
  });
  it("answers 202 at once and drains after the response (tick secret on POST, cron secret on GET)", async () => {
    const a = await call("POST", TICK);
    expect(a.status).toBe(202);
    expect(await a.json()).toMatchObject({ accepted: true });
    await flush();
    expect(runTick).toHaveBeenCalledTimes(1);
    expect(checkAlert).toHaveBeenCalledTimes(1);
    expect((await call("GET", "Bearer cron-secret-bbbbbbbbbbbbbbbb")).status).toBe(202);
    await flush();
    expect(runTick).toHaveBeenCalledTimes(2);
  });
  it("does not start a second drain while one is running in the same instance", async () => {
    let release!: () => void;
    runTick.mockReturnValueOnce(new Promise((r) => { release = () => r(OK); }));
    expect((await call("POST", TICK)).status).toBe(202);
    const b = await call("POST", TICK);
    expect(await b.json()).toMatchObject({ accepted: true, running: true });
    expect(runTick).toHaveBeenCalledTimes(1);
    release();
    await flush();
  });
  it("keeps the old 200 body with ?wait=1", async () => {
    const a = await call("POST", TICK, "?wait=1");
    expect(a.status).toBe(200);
    expect(await a.json()).toMatchObject({ processed: 3, failed: 1, dead: 0, ms: 12 });
  });
  it("answers 500 with no detail when a waited tick throws", async () => {
    runTick.mockRejectedValue(new Error("secret internals"));
    const r = await call("POST", TICK, "?wait=1");
    expect(r.status).toBe(500);
    expect(JSON.stringify(await r.json())).not.toMatch(/internals/);
  });
  it("a failed background drain releases the lock", async () => {
    runTick.mockRejectedValueOnce(new Error("boom"));
    expect((await call("POST", TICK)).status).toBe(202);
    await flush();
    expect((await call("POST", TICK)).status).toBe(202);
    await flush();
    expect(runTick).toHaveBeenCalledTimes(2);
  });
});
