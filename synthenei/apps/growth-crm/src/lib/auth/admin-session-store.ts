// AUD-070 (SEC-030/031): server-side platform-admin session registry (table public.platform_admin_sessions, migration 0034).
// Every call goes through SECURITY DEFINER RPCs with the admin's own JWT: no service role is needed.
export type AdminSidState = "active" | "revoked" | "unavailable";

interface Rpc { rpc(fn: string, args?: Record<string, unknown>): PromiseLike<{ data: unknown; error: { code?: string; message?: string } | null }> }

/** Migration 0034 not applied yet: function or table missing. Treated as "unavailable", never as "revoked". */
export const isNotDeployed = (e: { code?: string; message?: string } | null) =>
  !!e && (e.code === "PGRST202" || e.code === "42883" || e.code === "42P01" || e.code === "PGRST205");

/** Record a new session id at sign-in. Returns false only on a real failure (not when the migration is missing). */
export async function registerAdminSession(sb: Rpc, sid: string): Promise<boolean> {
  const { error } = await sb.rpc("register_admin_session", { p_sid: sid });
  return !error || isNotDeployed(error);
}

/** 'active' | 'revoked' (also when the admin row is gone or inactive) | 'unavailable' (migration not applied). Other errors fail closed as 'revoked'. */
export async function adminSidState(sb: Rpc, sid: string | undefined): Promise<AdminSidState> {
  if (!sid) return "revoked";
  const { data, error } = await sb.rpc("admin_session_state", { p_sid: sid });
  if (isNotDeployed(error)) return "unavailable";
  if (error) return "revoked";
  return data === "active" ? "active" : "revoked";
}

/** Revoke one session (own) or, with no argument to revokeAll, every session of the signed-in admin. Best effort. */
export async function revokeAdminSession(sb: Rpc, sid: string | undefined): Promise<void> {
  if (sid) await sb.rpc("revoke_admin_session", { p_sid: sid });
}
export async function revokeAdminSessions(sb: Rpc, userId?: string): Promise<number> {
  const { data, error } = await sb.rpc("revoke_admin_sessions", { p_user_id: userId ?? null });
  return error ? 0 : Number(data ?? 0);
}
