import { describe, expect, it } from "vitest";
import { dbBackedStore, memoryStore, rateLimit } from "../rate-limit";

describe("rate limit", () => {
  it("allows up to the limit then blocks, per key, and resets after the window", async () => {
    const store = memoryStore();
    const cfg = { limit: 3, windowMs: 1000 };
    for (let i = 0; i < 3; i++) expect((await rateLimit("login", "a", cfg, { store, now: 0 })).ok).toBe(true);
    const blocked = await rateLimit("login", "a", cfg, { store, now: 500 });
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterSec).toBe(1);
    expect((await rateLimit("login", "b", cfg, { store, now: 500 })).ok).toBe(true);
    expect((await rateLimit("login", "a", cfg, { store, now: 1001 })).ok).toBe(true);
  });
});

describe("shared store (AUD-113)", () => {
  // One fake database shared by two "instances", each with its own local bucket.
  const sharedDb = () => {
    const n = new Map<string, number>();
    return { rpc: async (_fn: string, a: Record<string, unknown>) => { const k = String(a.p_bucket); const c = (n.get(k) ?? 0) + 1; n.set(k, c); return { data: c <= Number(a.p_limit), error: null }; } };
  };
  it("a burst spread across two instances is limited as one", async () => {
    const db = sharedDb();
    const a = dbBackedStore(memoryStore(), () => db), b = dbBackedStore(memoryStore(), () => db);
    const cfg = { limit: 4, windowMs: 60_000 };
    const out: boolean[] = [];
    for (let i = 0; i < 6; i++) out.push((await rateLimit("x", "k", cfg, { store: i % 2 ? a : b, now: 0 })).ok);
    expect(out).toEqual([true, true, true, true, false, false]);
  });
  it("a database failure fails closed at the local ceiling instead of opening", async () => {
    const down = dbBackedStore(memoryStore(), () => { throw new Error("db down"); });
    const out: boolean[] = [];
    for (let i = 0; i < 4; i++) out.push((await rateLimit("x", "k", { limit: 2, windowMs: 1000 }, { store: down, now: 0 })).ok);
    expect(out).toEqual([true, true, false, false]);
  });
  it("an error reply (migration not applied) behaves like a failure, and an over-limit local bucket never reaches the database", async () => {
    let calls = 0;
    const bad = dbBackedStore(memoryStore(), () => ({ rpc: async () => { calls++; return { data: null, error: { code: "PGRST202" } }; } }));
    const out: boolean[] = [];
    for (let i = 0; i < 3; i++) out.push((await rateLimit("x", "k", { limit: 1, windowMs: 1000 }, { store: bad, now: 0 })).ok);
    expect(out).toEqual([true, false, false]);
    expect(calls).toBe(1);
  });
});
