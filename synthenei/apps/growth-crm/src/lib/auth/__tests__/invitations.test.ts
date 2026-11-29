import { describe, expect, it } from "vitest";
import { acceptAllQuietly, acceptInvitationById, listPendingInvitations, type InviteClient } from "../invitations";

const ID = "11111111-1111-1111-1111-111111111111";
const fake = (reply: (fn: string, args?: Record<string, unknown>) => { data: unknown; error: { code?: string; message?: string } | null }): InviteClient & { calls: string[] } => {
  const calls: string[] = [];
  return { calls, rpc: async (fn: string, args?: Record<string, unknown>) => { calls.push(fn); return reply(fn, args); } } as never;
};
const row = { id: ID, workspace_id: "w1", workspace_name: "Acme Sales", tenant_name: "Acme", role: "sales_rep", expires_at: "2027-01-01T00:00:00Z" };

describe("pending invitations", () => {
  it("maps the rows", async () => {
    const r = await listPendingInvitations(fake(() => ({ data: [row], error: null })));
    expect(r).toEqual([{ id: ID, workspaceId: "w1", workspaceName: "Acme Sales", tenantName: "Acme", role: "sales_rep", expiresAt: "2027-01-01T00:00:00Z" }]);
  });
  it("is empty when nothing is pending", async () => { expect(await listPendingInvitations(fake(() => ({ data: [], error: null })))).toEqual([]); });
  it("is empty when 0037 is not applied (PGRST202)", async () => {
    expect(await listPendingInvitations(fake(() => ({ data: null, error: { code: "PGRST202" } })))).toEqual([]);
  });
});

describe("accept", () => {
  it("accepts and reports the workspace", async () => {
    const sb = fake(() => ({ data: { accepted: 1, blocked: 0 }, error: null }));
    const known = await listPendingInvitations(fake(() => ({ data: [row], error: null })));
    const r = await acceptInvitationById(sb, ID, known);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.data).toEqual({ workspaceId: "w1", accepted: 1, blocked: 0 });
  });
  it("expired or unknown invitation: neutral not_found", async () => {
    const r = await acceptInvitationById(fake(() => ({ data: null, error: { code: "P0002" } })), ID);
    expect(r).toMatchObject({ ok: false, code: "not_found", message: "This invitation is no longer available." });
  });
  it("someone else's invitation or a suspended seat: neutral denial that names no account", async () => {
    for (const reply of [{ data: null, error: { code: "42501" } }, { data: { accepted: 0, blocked: 1 }, error: null }]) {
      const r = await acceptInvitationById(fake(() => reply), ID);
      expect(r).toMatchObject({ ok: false, code: "denied" });
      expect(r.message).not.toMatch(/exist|registered|account with/i);
    }
  });
  it("rejects a malformed id without calling the database", async () => {
    const sb = fake(() => ({ data: null, error: null }));
    expect((await acceptInvitationById(sb, "x")).ok).toBe(false);
    expect(sb.calls).toEqual([]);
  });
  it("missing function falls back with a clear, non-failing-hard result", async () => {
    const r = await acceptInvitationById(fake(() => ({ data: null, error: { code: "42883", message: "function does not exist" } })), ID);
    expect(r).toMatchObject({ ok: false, code: "error" });
    expect(await acceptAllQuietly(fake(() => ({ data: null, error: { code: "PGRST202" } })))).toBe(0);
  });
  it("quiet accept returns the count and never throws", async () => {
    expect(await acceptAllQuietly(fake(() => ({ data: { accepted: 2, blocked: 0 }, error: null })))).toBe(2);
    const boom: InviteClient = { rpc: () => { throw new Error("x"); } };
    expect(await acceptAllQuietly(boom)).toBe(0);
  });
});
