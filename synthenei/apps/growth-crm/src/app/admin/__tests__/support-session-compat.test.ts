// @vitest-environment node
// AUD-069: start_support_session is called with p_reason_rw (migration 0037) and falls back to the old shape when the function is absent.
import { describe, expect, it } from "vitest";
import type { Db } from "@/lib/db/client";
import { isMissingFunction } from "@/lib/db/errors";
import { startSupportSession } from "../_lib/repo";

type Call = Record<string, unknown>;
const db = (answer: (a: Call, n: number) => { data: unknown; error: { code?: string; message?: string } | null }) => {
  const calls: Call[] = [];
  return { calls, db: { rpc: async (_fn: string, a: Call) => { calls.push(a); return answer(a, calls.length); } } as unknown as Db };
};
const base = { workspaceId: "w1", reason: "Ticket 142: CSV import failing", minutes: 30 as const };

describe("isMissingFunction", () => {
  it("recognises PGRST202, 42883 and the message", () => {
    expect(isMissingFunction({ code: "PGRST202" })).toBe(true);
    expect(isMissingFunction({ code: "42883" })).toBe(true);
    expect(isMissingFunction({ message: "Could not find the function public.x" })).toBe(true);
    expect(isMissingFunction({ code: "42501" })).toBe(false);
    expect(isMissingFunction(null)).toBe(false);
  });
});

describe("startSupportSession compatibility", () => {
  it("sends the second reason separately", async () => {
    const t = db(() => ({ data: "s1", error: null }));
    await startSupportSession(t.db, { ...base, mode: "read_write", reasonRw: "fix stuck job 88" });
    expect(t.calls).toEqual([{ p_workspace_id: "w1", p_mode: "read_write", p_minutes: 30, p_reason: base.reason, p_reason_rw: "fix stuck job 88" }]);
  });
  it("falls back to the joined old shape when p_reason_rw is unknown", async () => {
    const t = db((_a, n) => (n === 1 ? { data: null, error: { code: "PGRST202" } } : { data: "s2", error: null }));
    expect(await startSupportSession(t.db, { ...base, mode: "read_write", reasonRw: "fix stuck job 88" })).toBe("s2");
    expect(t.calls[1]).toEqual({ p_workspace_id: "w1", p_mode: "read_write", p_minutes: 30, p_reason: `${base.reason} | read-write: fix stuck job 88` });
  });
  it("read_only never uses the new argument, and a real error is not retried", async () => {
    const ok = db(() => ({ data: "s3", error: null }));
    await startSupportSession(ok.db, { ...base, mode: "read_only" });
    expect(ok.calls[0]).not.toHaveProperty("p_reason_rw");
    const bad = db(() => ({ data: null, error: { code: "22023", message: "reason must be at least 20 characters" } }));
    await expect(startSupportSession(bad.db, { ...base, mode: "read_write", reasonRw: "x" })).rejects.toThrow();
    expect(bad.calls).toHaveLength(1);
  });
});
