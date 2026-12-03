// F76: "You cannot read comments on this record" for the Owner: authz.user_can_read is not reachable through the API (406).
import { describe, expect, it, vi } from "vitest";

const calls: string[] = [];
vi.mock("@/lib/db/client", () => ({ dbForRequest: async () => { throw new Error("no request"); } }));
import { canSelfRead, canUserRead } from "@/lib/notify/repo";
import type { Db } from "@/lib/db/client";

const table = (found: boolean) => async () => ({
  from: (t: string) => {
    const q = { select: () => q, eq: () => q, maybeSingle: async () => { calls.push(t); return { data: found ? { id: "r" } : null, error: null }; } };
    return q;
  },
}) as unknown as Db;
const rpcDb = (reply: { data?: unknown; error?: unknown }) => ({ rpc: async (fn: string) => { calls.push(fn); return { data: null, error: null, ...reply }; } }) as unknown as Db;

describe("canSelfRead (own token, row security decides)", () => {
  it("reads the record's own table", async () => {
    calls.length = 0;
    expect(await canSelfRead("w", "lead", "r", table(true))).toBe(true);
    expect(await canSelfRead("w", "obj:venue", "r", table(false))).toBe(false);
    expect(await canSelfRead("w", "nonsense", "r", table(true))).toBe(false);
    expect(calls).toEqual(["leads", "records"]);
  });
});
describe("canUserRead (another user, service role)", () => {
  it("calls the public wrapper", async () => {
    calls.length = 0;
    expect(await canUserRead(rpcDb({ data: true }), "u", "w", "lead", "r")).toBe(true);
    expect(calls).toEqual(["user_can_read"]);
  });
  it("before migration 0049 nobody else is readable; other errors still throw", async () => {
    expect(await canUserRead(rpcDb({ error: { code: "PGRST202" } }), "u", "w", "lead", "r")).toBe(false);
    await expect(canUserRead(rpcDb({ error: { code: "XX000" } }), "u", "w", "lead", "r")).rejects.toThrow();
  });
});
