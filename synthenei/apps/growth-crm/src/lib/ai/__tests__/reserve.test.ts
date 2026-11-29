// AUD-072: the gateway reserves budget before the provider call and settles after. A fake store serialises reservations the way
// public.ai_usage_reserve does (advisory lock + check + insert in one step), so the test proves no overspend under concurrency.
import { describe, expect, it, vi } from "vitest";
import { runAi } from "../gateway";
import { supabaseStore } from "../store";
import { AiError, type AiRequest, type AiStore, type CapStatus, type GatewayDeps, type PolicyRow, type Reservation, type ReserveInput } from "../types";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db/service", () => ({ serviceDb: () => ({}) }));
vi.mock("@/lib/connectors/core/vault", () => ({ supabaseVault: () => ({}) }));

const WHO = { tenantId: "t1", workspaceId: "w1", principalKind: "user" as const, principalId: "u1" };
const POLICY: PolicyRow = { tenantId: "t1", monthlyCallCap: null, monthlyTokenCap: null, perUserDailyCap: null, piiRedaction: true, storePrompts: "redacted", features: { reply_draft: true } };
const REQ: AiRequest = { feature: "reply_draft", system: "Draft.", messages: [{ role: "user", content: "hello" }], maxTokens: 100 };
const STALE_OK: CapStatus = { allowed: true, reason: null, usage: { calls_month: 0, tokens_month: 0, user_calls_today: 0 }, caps: { monthly_call_cap: null, monthly_token_cap: null, per_user_daily_cap: null, plan_calls: null } };

interface Row { id: number; at: string; tokens: number; status: "pending" | "settled" }

/** In-memory ledger with the same semantics as the SQL: the check and the insert happen with no await between them. */
function ledger(capCalls: number | null, capTokens: number | null) {
  const rows: Row[] = []; let next = 1;
  const reserve = async (r: ReserveInput): Promise<Reservation> => {
    await Promise.resolve();   // yield: callers interleave here, exactly where the old code raced
    const est = r.estInputTokens + r.estOutputTokens;
    if (capCalls !== null && rows.length >= capCalls) return { kind: "denied", reason: "monthly_calls" };
    if (capTokens !== null && rows.reduce((n, x) => n + x.tokens, 0) + est > capTokens) return { kind: "denied", reason: "monthly_tokens" };
    const row: Row = { id: next++, at: "2026-11-29T00:00:00Z", tokens: est, status: "pending" };
    rows.push(row);
    return { kind: "reserved", id: row.id, at: row.at };
  };
  return { rows, reserve };
}

function rig(opts: { capCalls?: number | null; capTokens?: number | null; legacy?: boolean; failSettle?: boolean; outTokens?: number } = {}) {
  const l = ledger(opts.capCalls ?? null, opts.capTokens ?? null);
  const legacyUsage: unknown[] = [], settled: unknown[] = [], refunded: unknown[] = [];
  const store: AiStore = {
    getPolicy: async () => POLICY,
    listProviders: async () => [],
    capStatus: async () => STALE_OK,   // every parallel caller sees the same stale pre-call numbers: the old race
    insertUsage: async (u) => { legacyUsage.push(u); },
    insertAudit: async () => undefined,
    ...(opts.legacy ? {} : {
      reserveUsage: l.reserve,
      settleUsage: async (s) => { if (opts.failSettle) throw new Error("x"); const r = l.rows.find((x) => x.id === s.id)!; r.tokens = s.inputTokens + s.outputTokens; r.status = "settled"; settled.push(s); },
      refundUsage: async (s) => { refunded.push(s); l.rows.splice(l.rows.findIndex((x) => x.id === s.id), 1); },
    }),
  };
  const complete = vi.fn(async (r: { model: string }) => ({ text: "ok", inputTokens: 5, outputTokens: opts.outTokens ?? 10, model: r.model, stopReason: "end_turn" }));
  const deps: GatewayDeps = { store, keys: { resolve: async () => ({ key: "k", byok: false }) }, adapter: () => ({ id: "anthropic", complete }), env: {}, uuid: () => "a1" };
  return { deps, l, legacyUsage, settled, refunded, complete };
}

describe("AUD-072: reserve, then settle", () => {
  it("reserves before the provider call and settles the real tokens after it", async () => {
    const r = rig();
    const out = await runAi(r.deps, WHO, REQ);
    expect(out.text).toBe("ok");
    expect(r.l.rows).toEqual([expect.objectContaining({ status: "settled", tokens: 15 })]);   // the estimate (~102) was replaced by 5 + 10
    expect(r.settled).toHaveLength(1);
    expect(r.legacyUsage).toHaveLength(0);   // no second row
  });

  it("parallel requests cannot exceed a call cap even when every caller saw the same stale usage", async () => {
    const r = rig({ capCalls: 3 });
    const res = await Promise.allSettled(Array.from({ length: 10 }, () => runAi(r.deps, WHO, REQ)));
    expect(res.filter((x) => x.status === "fulfilled")).toHaveLength(3);
    for (const x of res) if (x.status === "rejected") expect(x.reason).toMatchObject({ code: "cap_reached", detail: { reason: "monthly_calls" } });
    expect(r.complete).toHaveBeenCalledTimes(3);   // the vendor was called exactly cap times, not 10
    expect(r.l.rows).toHaveLength(3);
  });

  it("parallel requests cannot exceed a token cap: pending estimates count against it", async () => {
    // each call estimates ceil(chars/3.5)+100 = ~102 tokens; a 250-token cap fits two
    const r = rig({ capTokens: 250 });
    const res = await Promise.allSettled(Array.from({ length: 6 }, () => runAi(r.deps, WHO, REQ)));
    expect(res.filter((x) => x.status === "fulfilled")).toHaveLength(2);
    expect(r.complete).toHaveBeenCalledTimes(2);
  });

  it("a denied reservation never reaches the provider and leaves no row", async () => {
    const r = rig({ capCalls: 0 });
    await expect(runAi(r.deps, WHO, REQ)).rejects.toMatchObject({ code: "cap_reached" });
    expect(r.complete).not.toHaveBeenCalled();
    expect(r.l.rows).toHaveLength(0);
  });

  it("a failed provider call is settled with zero tokens: it still counts as a call", async () => {
    const r = rig();
    (r.complete as unknown as { mockRejectedValueOnce(e: unknown): void }).mockRejectedValueOnce(new AiError("provider_error"));
    await expect(runAi(r.deps, WHO, REQ)).rejects.toMatchObject({ code: "provider_error" });
    expect(r.l.rows).toEqual([expect.objectContaining({ status: "settled", tokens: 0 })]);
  });

  it("an adapter that cannot even be built refunds the reservation", async () => {
    const r = rig();
    r.deps.adapter = () => { throw new Error("no adapter"); };
    await expect(runAi(r.deps, WHO, REQ)).rejects.toThrow("no adapter");
    expect(r.refunded).toHaveLength(1);
    expect(r.l.rows).toHaveLength(0);
  });

  it("a settle that is not recorded discards the output (audit_failed), as before", async () => {
    const r = rig({ failSettle: true });
    await expect(runAi(r.deps, WHO, REQ)).rejects.toMatchObject({ code: "audit_failed" });
  });

  it("tolerates the migration being absent: no reserve function means the old insert-after-call path", async () => {
    const r = rig({ legacy: true });
    await runAi(r.deps, WHO, REQ);
    expect(r.legacyUsage).toHaveLength(1);
  });

  it("an `unavailable` reservation (functions missing in the database) also falls back to insert-after-call", async () => {
    const r = rig({ legacy: true });
    r.deps.store.reserveUsage = async () => ({ kind: "unavailable" });
    await runAi(r.deps, WHO, REQ);
    expect(r.legacyUsage).toHaveLength(1);
  });

  it("a reservation that errors for any other reason fails closed", async () => {
    const r = rig();
    r.deps.store.reserveUsage = async () => { throw new Error("db down"); };
    await expect(runAi(r.deps, WHO, REQ)).rejects.toMatchObject({ code: "cap_reached" });
    expect(r.complete).not.toHaveBeenCalled();
  });
});

describe("supabaseStore reserve/settle mapping", () => {
  const withRpc = (impl: (fn: string, args: Record<string, unknown>) => { data: unknown; error: { message?: string; code?: string } | null }) =>
    supabaseStore({ rpc: async (fn: string, args: Record<string, unknown>) => impl(fn, args) } as never, () => ({}) as never);
  const input: ReserveInput = { tenantId: "t1", workspaceId: "w1", principalKind: "user", principalId: "u1", feature: "reply_draft", provider: "anthropic", model: "m", estInputTokens: 10.7, estOutputTokens: 100 };

  it("maps an allowed answer, passing whole-number estimates", async () => {
    let args: Record<string, unknown> = {};
    const s = withRpc((fn, a) => { args = { fn, ...a }; return { data: { allowed: true, id: 7, at: "2026-11-29T00:00:00Z" }, error: null }; });
    expect(await s.reserveUsage!(input)).toEqual({ kind: "reserved", id: 7, at: "2026-11-29T00:00:00Z" });
    expect(args).toMatchObject({ fn: "ai_usage_reserve", p_est_in: 10, p_est_out: 100, p_user: "u1" });
  });
  it("maps a refusal with its reason", async () => {
    expect(await withRpc(() => ({ data: { allowed: false, reason: "monthly_tokens" }, error: null })).reserveUsage!(input)).toEqual({ kind: "denied", reason: "monthly_tokens" });
  });
  it("maps a missing function (migration not applied) to unavailable, any other error to a throw", async () => {
    expect(await withRpc(() => ({ data: null, error: { code: "PGRST202", message: "Could not find the function public.ai_usage_reserve" } })).reserveUsage!(input)).toEqual({ kind: "unavailable" });
    expect(await withRpc(() => ({ data: null, error: { code: "42883", message: "function does not exist" } })).reserveUsage!(input)).toEqual({ kind: "unavailable" });
    await expect(withRpc(() => ({ data: null, error: { code: "42501", message: "not allowed" } })).reserveUsage!(input)).rejects.toThrow();
    await expect(withRpc(() => ({ data: { allowed: true }, error: null })).reserveUsage!(input)).rejects.toThrow();
  });
  it("settle throws unless the database confirms one row", async () => {
    const ok = withRpc(() => ({ data: true, error: null }));
    await expect(ok.settleUsage!({ id: 1, at: "x", inputTokens: 1, outputTokens: 1, costMicroUsd: 1, latencyMs: 1 })).resolves.toBeUndefined();
    const no = withRpc(() => ({ data: false, error: null }));
    await expect(no.settleUsage!({ id: 1, at: "x", inputTokens: 1, outputTokens: 1, costMicroUsd: 1, latencyMs: 1 })).rejects.toThrow();
  });
});
