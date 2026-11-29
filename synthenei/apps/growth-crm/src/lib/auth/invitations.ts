// Existing-user invitation acceptance (AUD-069 / SEC-024, migration 0037). Pure logic over an injected client so it is testable with fakes.
// Feature-detected: when 0037 is not applied (PGRST202 / 42883) every function degrades to the previous behaviour (no pending list, nothing to accept).
import { isMissingFunction, type PgErrorLike } from "../db/errors";
import { failResult, okResult, type ActionResult } from "../actions/result";

export interface PendingInvitation { id: string; workspaceId: string; workspaceName: string; tenantName: string; role: string; expiresAt: string }
interface Row { id: string; workspace_id: string; workspace_name: string | null; tenant_name: string | null; role: string; expires_at: string }
type Reply<T> = PromiseLike<{ data: T | null; error: PgErrorLike | null }>;
export interface InviteClient { rpc(fn: string, args?: Record<string, unknown>): Reply<unknown> }

/** Pending invitations for the signed-in user's confirmed address. [] on any failure or when the function does not exist yet. */
export async function listPendingInvitations(sb: InviteClient): Promise<PendingInvitation[]> {
  const { data, error } = await sb.rpc("my_pending_invitations");
  if (error || !Array.isArray(data)) return [];
  return (data as Row[]).map((r) => ({ id: r.id, workspaceId: r.workspace_id, workspaceName: r.workspace_name ?? "", tenantName: r.tenant_name ?? "", role: r.role, expiresAt: r.expires_at }));
}

export interface AcceptData { workspaceId: string | null; accepted: number; blocked: number }

/** Accept one invitation (the caller must own it: the database matches it to the caller's email). Messages are neutral: no account-existence hints. */
export async function acceptInvitationById(sb: InviteClient, id: string, known: PendingInvitation[] = []): Promise<ActionResult<AcceptData>> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return failResult("invalid", "This invitation is no longer available.");
  const { data, error } = await sb.rpc("accept_invitation", { p_invitation_id: id });
  if (error) {
    if (isMissingFunction(error)) return failResult("error", "Invitations cannot be accepted here yet. Ask your admin to resend the invitation.");
    if (error.code === "42501") return failResult("denied", "This invitation is not available for your account.");
    if (error.code === "P0002") return failResult("not_found", "This invitation is no longer available.");
    return failResult("error", "Something went wrong. Try again.");
  }
  const r = (data ?? {}) as { accepted?: number; blocked?: number };
  const accepted = Number(r.accepted ?? 0), blocked = Number(r.blocked ?? 0);
  if (!accepted) return failResult("denied", "This invitation is not available for your account.");
  const ws = known.find((k) => k.id === id)?.workspaceId ?? null;
  return okResult("Invitation accepted.", { data: { workspaceId: ws, accepted, blocked } });
}

/** Best effort after an emailed invite link was verified: accept everything addressed to this person. Never throws, never reveals anything. */
export async function acceptAllQuietly(sb: InviteClient): Promise<number> {
  try {
    const { data, error } = await sb.rpc("accept_invitation", { p_invitation_id: null });
    if (error) return 0;
    return Number((data as { accepted?: number } | null)?.accepted ?? 0);
  } catch { return 0; }
}
