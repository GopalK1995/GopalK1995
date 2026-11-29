// Server side: resolve the caller's platform role and enforce platform.* permissions.
import { redirect } from "next/navigation";
import { requirePlatformAdmin } from "@/lib/auth/server";
import { adminSidState } from "@/lib/auth/admin-session-store";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Session } from "@/lib/auth/session";
import { assertPlatformFor, asPlatformRole, roleCan, type PlatformPerm, type PlatformRole } from "./platform-authz";

export interface PlatformCtx { session: Session; role: PlatformRole }

/**
 * Demo platform admins act as super_admin. Real: the cookie is only a routing hint, so every admin request re-checks
 * (AUD-070, SEC-031) that the platform_admins row exists and is active and that this session id has not been revoked.
 * A missing or inactive row, an unreadable table or a revoked session is refused (redirect to /forbidden), never downgraded.
 */
export async function platformCtx(): Promise<PlatformCtx> {
  const session = await requirePlatformAdmin();
  if (session.demo) return { session, role: "super_admin" };
  const sb = await createSupabaseServerClient();
  if (!sb) redirect("/forbidden?page=/admin");
  const { data } = await sb.from("platform_admins").select("platform_role,is_active").eq("user_id", session.uid).maybeSingle();
  const row = data as { platform_role?: string; is_active?: boolean } | null;
  if (!row || row.is_active === false) redirect("/forbidden?page=/admin");
  // "unavailable" = migration 0034 not applied yet (UNVERIFIED on live): fall back to the cookie lifetime checks in middleware.
  if ((await adminSidState(sb, session.sid)) === "revoked") redirect("/admin/login?error=revoked");
  return { session, role: asPlatformRole(row.platform_role) };
}

/** For every admin server action and page: throws AuthzError (use runAdmin) when the platform role lacks `perm`. */
export async function assertPlatform(perm: PlatformPerm): Promise<PlatformCtx> {
  const ctx = await platformCtx();
  assertPlatformFor(ctx.session.uid, ctx.role, perm);
  return ctx;
}
export async function platformCan(perm: PlatformPerm): Promise<boolean> {
  const { role } = await platformCtx();
  return roleCan(role, perm);
}
