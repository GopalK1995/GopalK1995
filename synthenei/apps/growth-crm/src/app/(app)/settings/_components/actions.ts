"use server";
// Settings mutations. Member administration (invite, change role, suspend, reactivate, territories) is real: each action
// runs assertCan, the privilege-escalation guards (settings/roles/_lib/guards.ts), then the repositories/RPCs; RLS and the
// guard triggers of migrations 0005/0013 are the second line. Demo sessions validate and answer, and never build a client.
// Branding, pipeline and erasure below are unchanged (demo-only until their owning tasks).
import { requireActive } from "@/lib/auth/server";
import { can } from "@/lib/auth/roles";
import { failResult, okResult, type ActionResult } from "@/lib/actions/result";
import { DbError } from "@/lib/db/errors";
import { adminCtx, realDb, type AdminCtx } from "../roles/_lib/ctx";
import { checkMemberChange, checkRoleAssignment } from "../roles/_lib/guards";
import { act, customRolesBlocked, loadWorld, refOf, roleOfMember, rpc, verdict } from "../roles/_lib/ops";
import { attributesSchema, changeRoleSchema, inviteSchema, memberIdSchema } from "../roles/_lib/schemas";
import { activeOwnerCount, setMemberActive, setMemberAttributes, setMemberRole } from "../roles/_lib/store";
import { sa } from "../roles/_lib/strings";
import { resolveBrandHue } from "@/lib/brand/palette";

const DEMO = "Demo: nothing was saved or sent.";
const SUPPORT = failResult("denied", "Not available in a support session.");
const notFound = () => failResult("not_found", sa("memberNotFound"));

/** Invite: real invite_member RPC (existing confirmed user is added at once, new user gets an invitation row) then the
 *  admin invite email. A custom role is applied right away for an existing user; for a new user it is applied after accept. */
export async function inviteMember(input: { email: string; roleId: string; fullName?: string; districts?: string[] }): Promise<ActionResult> {
  return act(async () => {
    const v = inviteSchema.parse(input);
    const c = await adminCtx("members.invite");
    const db = c.demo ? null : await realDb(c);
    const w = await loadWorld(c, db);
    const role = w.roles.find((r) => r.id === v.roleId);
    if (!role) return failResult("not_found", sa("roleNotFound"));
    const bad = verdict(checkRoleAssignment(c.actor, refOf(role))) ?? (role.isSystem ? null : customRolesBlocked(w.policy));
    if (bad) return bad;
    // invite_member upserts the membership of an existing account: inviting yourself is refused by the database guard (shown as a
    // role error), and inviting a member would silently change their role or lift a suspension, skipping the member-change rules.
    const existing = w.members.find((m) => m.email.toLowerCase() === v.email);
    if (existing?.userId === c.actor.uid) return failResult("invalid", sa("inviteSelf"));
    if (existing) return failResult("invalid", sa(existing.isActive ? "inviteAlreadyMember" : "inviteSuspendedMember", { email: v.email }));
    if (w.policy.maxSeats != null && w.members.filter((m) => m.isActive).length >= w.policy.maxSeats)
      return failResult("denied", sa("seatCap", { n: w.policy.maxSeats }));
    if (c.demo || !db) return okResult(sa("inviteDone", { email: v.email, role: role.name }), { sub: sa("demoNotice") });
    let res: { status?: string; user_id?: string } | null;
    try {
      res = (await rpc(db, "invite_member", { p_ws: c.ws, p_email: v.email, p_role: role.baseRole, p_full_name: v.fullName || null, p_districts: v.districts })) as typeof res;
    } catch (e) {
      // The sign-in address can differ from the profile address in the member list: the database still knows it is you.
      if (e instanceof DbError && /change your own role/.test(e.detail ?? "")) return failResult("invalid", sa("inviteSelf"));
      throw e;
    }
    // AUD-069 (SEC-024): the answer is the same whether or not the address already has an account, so inviting cannot be used to
    // find out who is registered. Since migration 0037 the RPC always creates an invitation that the person must accept; before it
    // is applied the RPC still seats an existing user at once (status member_added), and the custom role is applied for that case.
    if (res?.status === "member_added") {
      if (!role.isSystem && res.user_id) await setMemberRole(db, c.ws, res.user_id, role.id);
    } else {
      await sendInviteEmail(v.email, { uid: c.actor.uid, workspaceId: c.ws }, v.fullName); // best effort: an address with an account has no invite email, and the answer must not say so
    }
    const sub = [sa("inviteNeutral"), role.isSystem ? "" : sa("inviteCustomLater")].filter(Boolean).join(" ");
    return okResult(sa("inviteDone", { email: v.email, role: role.name }), { sub });
  });
}

async function sendInviteEmail(email: string, actor: { uid?: string; workspaceId?: string }, fullName?: string): Promise<boolean> {
  try {
    const [{ serviceAs }, { headers }, { authRedirectBase }] = await Promise.all([import("@/lib/db/service-access"), import("next/headers"), import("@/lib/security/origin")]);
    // AUD-070 (SEC-033): invite links point at APP_BASE_URL, never at a request header.
    const origin = authRedirectBase(process.env, (await headers()).get("host")) ?? undefined;
    const { error } = await serviceAs(actor, "member-invite-email").auth.admin.inviteUserByEmail(email, {
      data: fullName ? { full_name: fullName } : undefined,
      redirectTo: origin ? `${origin}/auth/callback?next=/auth/accept-invite` : undefined,
    });
    return !error;
  } catch {
    return false;
  }
}

const RESEND_PER_MEMBER = { limit: 3, windowMs: 60 * 60_000 };

/** A fresh set-password link for a member who never got in (their invite link was used up or expired). Owner only; the target must be a
 *  member of the caller's workspace, and the address comes from their sign-in account, never from the browser. Any other id reads as missing. */
export async function resendSignInLink(userId: string): Promise<ActionResult> {
  return act(async () => {
    const v = memberIdSchema.parse({ userId });
    const c = await adminCtx("members.manage");
    if (c.actor.baseRole !== "owner") return failResult("denied", sa("resendOwnerOnly"));
    const { db, m } = await targetOf(c, v.userId);
    if (!m) return notFound();
    if (m.userId === c.actor.uid || !m.isActive || m.lastSeenAt) return failResult("invalid", sa("resendNotNeeded"));
    if (c.demo || !db) return okResult(sa("resendDone", { name: m.name }), { sub: sa("demoNotice") });
    const { rateLimit, LIMITS } = await import("@/lib/security/rate-limit");
    const mine = await rateLimit("member-resend", `${c.ws}:${m.userId}`, RESEND_PER_MEMBER);
    if (!mine.ok || !(await rateLimit("member-resend-by", c.actor.uid, LIMITS.invite)).ok) return failResult("denied", sa("resendTooMany"));
    // Membership is proven above; only now is the service role used.
    const sent = await sendSignInLink(m.userId, { uid: c.actor.uid, workspaceId: c.ws });
    if (sent === "limit") return failResult("invalid", sa("resendEmailLimit"));
    if (sent === "failed") return failResult("invalid", sa("resendFailed"));
    return okResult(sa("resendDone", { name: m.name }), { sub: sa("resendSub") });
  });
}

async function sendSignInLink(userId: string, actor: { uid?: string; workspaceId?: string }): Promise<"sent" | "limit" | "failed"> {
  try {
    const [{ serviceAs }, { headers }, { authRedirectBase }] = await Promise.all([import("@/lib/db/service-access"), import("next/headers"), import("@/lib/security/origin")]);
    const origin = authRedirectBase(process.env, (await headers()).get("host")) ?? undefined;
    // The service client uses the implicit flow: a PKCE link would only open in the sender's own browser.
    const auth = serviceAs(actor, "member-invite-email").auth;
    const who = await auth.admin.getUserById(userId);
    const email = who.data?.user?.email;
    if (who.error || !email) return "failed";
    const { error } = await auth.resetPasswordForEmail(email, origin ? { redirectTo: `${origin}/auth/callback?next=/auth/accept-invite` } : undefined);
    if (!error) return "sent";
    console.warn(`[member-resend] email not sent: ${error.code ?? error.status ?? "error"}`);
    return error.status === 429 || /rate_limit/.test(error.code ?? "") ? "limit" : "failed";
  } catch (e) {
    console.warn(`[member-resend] ${e instanceof Error ? e.message : "error"}`);
    return "failed";
  }
}

async function targetOf(c: AdminCtx, userId: string) {
  const db = c.demo ? null : await realDb(c);
  const w = await loadWorld(c, db);
  const m = w.members.find((x) => x.userId === userId);
  const r = m ? roleOfMember(w.roles, m) : undefined;
  return { db, w, m, r };
}

export async function changeMemberRole(userId: string, roleId: string): Promise<ActionResult> {
  return act(async () => {
    const v = changeRoleSchema.parse({ userId, roleId });
    const c = await adminCtx("members.manage");
    const { db, w, m, r } = await targetOf(c, v.userId);
    const next = w.roles.find((x) => x.id === v.roleId);
    if (!m || !r) return notFound();
    if (!next) return failResult("not_found", sa("roleNotFound"));
    const bad = verdict(checkMemberChange(c.actor, { userId: m.userId, isActive: m.isActive, role: refOf(r) }, { kind: "role", to: refOf(next) }, activeOwnerCount(w.members)))
      ?? (next.isSystem ? null : customRolesBlocked(w.policy));
    if (bad) return bad;
    if (c.demo || !db) return okResult(sa("roleChanged", { name: m.name, role: next.name }), { sub: sa("demoNotice") });
    await setMemberRole(db, c.ws, m.userId, next.id); // guard trigger re-checks; the audit trigger on memberships records old and new role
    return okResult(sa("roleChanged", { name: m.name, role: next.name }), { sub: sa("inThisWorkspaceOnly") });
  });
}

async function setActive(userId: string, active: boolean): Promise<ActionResult> {
  return act(async () => {
    const v = memberIdSchema.parse({ userId });
    const c = await adminCtx("members.manage");
    const { db, w, m, r } = await targetOf(c, v.userId);
    if (!m || !r) return notFound();
    const bad = verdict(checkMemberChange(c.actor, { userId: m.userId, isActive: m.isActive, role: refOf(r) }, { kind: active ? "reactivate" : "suspend" }, activeOwnerCount(w.members)));
    if (bad) return bad;
    if (c.demo || !db) return okResult(sa(active ? "reactivated" : "suspended", { name: m.name }), { sub: sa("demoNotice") });
    await setMemberActive(db, c.ws, m.userId, active);
    return okResult(sa(active ? "reactivated" : "suspended", { name: m.name }), { sub: sa(active ? "inThisWorkspaceOnly" : "suspendedSub") });
  });
}
export async function suspendMember(userId: string): Promise<ActionResult> { return setActive(userId, false); }
export async function reactivateMember(userId: string): Promise<ActionResult> { return setActive(userId, true); }

/** Membership attributes: districts (territories) and regions. Same scope rules as a role change, never your own. */
export async function setMemberTerritory(userId: string, districts: string[], regions: string[]): Promise<ActionResult> {
  return act(async () => {
    const v = attributesSchema.parse({ userId, districts, regions });
    const c = await adminCtx("members.manage");
    const { db, w, m, r } = await targetOf(c, v.userId);
    if (!m || !r) return notFound();
    const bad = verdict(checkMemberChange(c.actor, { userId: m.userId, isActive: m.isActive, role: refOf(r) }, { kind: "role", to: refOf(r) }, activeOwnerCount(w.members)));
    if (bad) return bad;
    const d = [...new Set(v.districts)], g = [...new Set(v.regions)];
    if (c.demo || !db) return okResult(sa("territorySaved", { name: m.name }), { sub: sa("demoNotice") });
    try {
      await setMemberAttributes(db, c.ws, m.userId, d, g);
    } catch (e) {
      if (e instanceof DbError && e.code === "unique") return failResult("invalid", sa("districtTaken"));
      throw e;
    }
    return okResult(sa("territorySaved", { name: m.name }));
  });
}

export async function saveBranding(input: { name: string; product: string; hue: number }): Promise<ActionResult<{ hue: number }>> {
  const { session, active } = await requireActive();
  if (active.support) return SUPPORT;
  if (!can("branding", { role: active.role, support: active.support }) || active.tenant.primaryOwnerId !== session.uid)
    return failResult("denied", "Only the tenant's primary owner can change branding.");
  const hue = Math.round(Number(input.hue));
  if (!Number.isFinite(hue) || hue < 0 || hue > 359) return failResult("invalid", "Hue must be 0 to 359.");
  if (!input.name.trim() || input.name.length > 40 || input.product.length > 40) return failResult("invalid", "Name and product name: 1 to 40 characters.");
  // Recomputed here from the hue (never trusted from the client). A colliding or unreadable hue is auto-adjusted and reported (AUD-178).
  const r = resolveBrandHue(hue);
  return okResult(r.warning ? `Branding saved for ${active.tenant.name}. ${r.warning}` : `Branding saved for ${active.tenant.name}`, { sub: `Hue ${r.hue} applies to all workspaces of ${active.tenant.name}. Demo: stored in this browser only.`, data: { hue: r.hue } });
}

export async function savePipeline(stages: { key: string; label: string; probability: number }[]): Promise<ActionResult> {
  const { active } = await requireActive();
  if (active.support?.mode === "read_only") return failResult("denied", "Read-only support session.");
  if (!(active.role === "owner" || active.role === "sales_manager")) return failResult("denied", "Owner or Sales Manager only.");
  if (stages.some((s) => !s.label.trim())) return failResult("invalid", "Every stage needs a name.");
  return okResult(`Pipeline saved: ${stages.length} stages`, { sub: `${active.ws.name} only. ${DEMO}` });
}

export async function completeErasure(requestId: string): Promise<ActionResult> {
  const { active } = await requireActive();
  if (active.support) return SUPPORT;
  if (!can("erase", { role: active.role, support: active.support }) || !can("privacyRequests", { role: active.role, support: active.support }))
    return failResult("denied", "Only the Owner can complete an erasure.");
  return okResult(`Erasure ${requestId} would run erase_lead()`, { sub: `Lead, contacts and messages removed; audit keeps a [pii] placeholder. ${DEMO}` });
}
