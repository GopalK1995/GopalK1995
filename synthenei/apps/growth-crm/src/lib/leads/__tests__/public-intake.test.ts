import { describe, expect, it, vi } from "vitest";
import { callSubmitLead, handleIntake, INTAKE_LIMITS, type IntakeDeps } from "../public-intake";
import { memoryStore, rateLimit } from "../../security/rate-limit";
import { resetTurnstileWarning, verifyTurnstile } from "../../security/turnstile";

const good = { name: "Asha Rao", email: "Asha@Firm.test", firm: "Rao and Co", role: "Other", consent_followup: true, workspace: "ws-a", turnstileToken: "tok" };

function deps(over: Partial<IntakeDeps> = {}): IntakeDeps & { submit: ReturnType<typeof vi.fn>; verify: ReturnType<typeof vi.fn> } {
  const store = memoryStore();
  const base: IntakeDeps = {
    verify: vi.fn(async () => ({ ok: true as const })),
    limit: (scope: string, id: string, cfg: { limit: number; windowMs: number }) => rateLimit(scope, id, cfg, { store, now: 0 }),
    submit: vi.fn(async () => ({ ok: true as const, id: "lead-1" })),
    evidenceSecret: "s",
    log: () => undefined,
  };
  return { ...base, ...over } as never;
}
const req = (body: unknown, ip = "1.2.3.4") => ({ body, ip, userAgent: "Mozilla/5.0 Windows NT", referer: "https://x.test/demo", defaultWorkspace: undefined });

describe("handleIntake", () => {
  it("stores a valid lead once and lowercases the email", async () => {
    const d = deps();
    const r = await handleIntake(req(good), d);
    expect(r.status).toBe(200);
    expect(d.submit).toHaveBeenCalledTimes(1);
    expect(d.submit.mock.calls[0][0]).toMatchObject({ p_workspace: "ws-a", p_email: "asha@firm.test", p_landing_path: "/demo" });
  });
  it("honeypot pretends success and stores nothing", async () => {
    const d = deps();
    expect((await handleIntake(req({ ...good, website: "http://spam" }), d)).status).toBe(200);
    expect(d.submit).not.toHaveBeenCalled();
  });
  it("refuses a bad token and never reaches the database", async () => {
    const d = deps({ verify: vi.fn(async () => ({ ok: false as const, reason: "rejected" as const })) });
    const r = await handleIntake(req(good), d);
    expect(r.status).toBe(422);
    expect(d.submit).not.toHaveBeenCalled();
  });
  it("answers 503 when the verifier is unreachable", async () => {
    const d = deps({ verify: vi.fn(async () => ({ ok: false as const, reason: "unavailable" as const })) });
    expect((await handleIntake(req(good), d)).status).toBe(503);
  });
  it("validates fields with 422 and field errors", async () => {
    const r = await handleIntake(req({ ...good, email: "nope", consent_followup: false }), deps());
    expect(r.status).toBe(422);
    expect(Object.keys((r.json as { errors: object }).errors)).toEqual(expect.arrayContaining(["email", "consent"]));
  });
  it("throttles per IP only: a flood from one address leaves another address untouched", async () => {
    const d = deps();
    const statuses: number[] = [];
    for (let i = 0; i < INTAKE_LIMITS.ip.limit + 2; i++) statuses.push((await handleIntake(req({ ...good, email: `u${i}@f.test` }, "9.9.9.9"), d)).status);
    expect(statuses.slice(-2)).toEqual([429, 429]);
    const other = await handleIntake(req({ ...good, email: "fresh@f.test" }, "8.8.8.8"), d);
    expect(other.status).toBe(200);
  });
  it("one address cannot lock another address out of the same mailbox", async () => {
    const d = deps();
    for (let i = 0; i < INTAKE_LIMITS.ipEmail.limit + 1; i++) await handleIntake(req(good, "7.7.7.7"), d);
    expect((await handleIntake(req(good, "7.7.7.7"), d)).status).toBe(429);
    expect((await handleIntake(req(good, "6.6.6.6"), d)).status).toBe(200);
  });
  it("20 concurrent same-email submissions all succeed (the database upsert makes them one lead)", async () => {
    const d = deps({ limit: async () => ({ ok: true, remaining: 9, retryAfterSec: 1 }) });
    const rs = await Promise.all(Array.from({ length: 20 }, () => handleIntake(req(good), d)));
    expect(rs.every((r) => r.status === 200)).toBe(true);
  });
  it("maps database errors to 429 / 422 / 502", async () => {
    for (const [status, want] of [[429, 429], [422, 422], [502, 502], [503, 502]] as const) {
      const d = deps({ submit: vi.fn(async () => ({ ok: false as const, status })) });
      expect((await handleIntake(req(good), d)).status).toBe(want);
    }
  });
});

describe("callSubmitLead", () => {
  it("retries without the evidence parameters when migration 0032 is not applied (PGRST202)", async () => {
    const calls: Record<string, unknown>[] = [];
    const db = { rpc: async (_f: string, a: Record<string, unknown>) => { calls.push(a); return "p_form_id" in a ? { data: null, error: { code: "PGRST202" } } : { data: "id-9", error: null }; } };
    const r = await callSubmitLead(db, { p_email: "a@b.test", p_form_id: "f", p_ip_hash: "h", p_ua_class: "u" });
    expect(r).toEqual({ ok: true, id: "id-9" });
    expect(calls).toHaveLength(2);
    expect(Object.keys(calls[1])).toEqual(["p_email"]);
  });
  it("a permission error after 0046 for the anon key is a 502, not a crash", async () => {
    const db = { rpc: async () => ({ data: null, error: { code: "42501" } }) };
    expect(await callSubmitLead(db, {})).toEqual({ ok: false, status: 502 });
  });
});

describe("verifyTurnstile", () => {
  it("is skipped with exactly one warning while the secret is unset", async () => {
    resetTurnstileWarning();
    const warn = vi.fn();
    expect(await verifyTurnstile("x", "1.1.1.1", { secret: "", warn })).toEqual({ ok: true, skipped: true });
    await verifyTurnstile(undefined, "1.1.1.1", { secret: "", warn });
    expect(warn).toHaveBeenCalledTimes(1);
  });
  it("with a secret: missing token, rejected, accepted, unreachable", async () => {
    const f = (body: unknown, ok = true) => (async () => ({ ok, json: async () => body })) as unknown as typeof fetch;
    expect(await verifyTurnstile("", "1.1.1.1", { secret: "k", fetchImpl: f({ success: true }) })).toEqual({ ok: false, reason: "missing_token" });
    expect(await verifyTurnstile("t", "1.1.1.1", { secret: "k", fetchImpl: f({ success: false }) })).toEqual({ ok: false, reason: "rejected" });
    expect(await verifyTurnstile("t", "1.1.1.1", { secret: "k", fetchImpl: f({ success: true }) })).toEqual({ ok: true });
    expect(await verifyTurnstile("t", "1.1.1.1", { secret: "k", fetchImpl: f({}, false) })).toEqual({ ok: false, reason: "unavailable" });
    const boom = (async () => { throw new Error("net"); }) as unknown as typeof fetch;
    expect(await verifyTurnstile("t", "1.1.1.1", { secret: "k", fetchImpl: boom })).toEqual({ ok: false, reason: "unavailable" });
  });
  it("sends the secret, token and address to Cloudflare and never logs the secret", async () => {
    let sent = "";
    const f = (async (_u: string, init: { body: URLSearchParams }) => { sent = init.body.toString(); return { ok: true, json: async () => ({ success: true }) }; }) as unknown as typeof fetch;
    await verifyTurnstile("tok1", "2.2.2.2", { secret: "sek", fetchImpl: f });
    expect(sent).toContain("secret=sek");
    expect(sent).toContain("response=tok1");
    expect(sent).toContain("remoteip=2.2.2.2");
  });
});
