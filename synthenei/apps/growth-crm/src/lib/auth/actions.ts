"use server";
import { needsStepUp, SET_PASSWORD_STEP_UP } from "./step-up";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { HOME_FOR } from "./roles";
import { GENERIC_AUTH_ERROR, LOGIN_LIMIT, RESET_LIMIT, SESSION_COOKIE, SUPPORT_COOKIE, TOTP_RE, WS_COOKIE, buildLiveSession, clientIp, isAppCookie, passwordProblem, reSign, sign, signSession, verifySession, verifySupport, type Session } from "./session";
import { createSupabaseServerClient } from "../supabase/server";
import { throttled as throttledBy } from "./throttle";
import { totpAttemptAllowed } from "./totp-throttle";
import { mfaGate, type GateClient } from "./mfa-gate";
import { recordAuthEvent, type AuthEvent } from "./audit-events";
import { PERSONAS, membershipsFor, tenantOf, userById, workspaceById } from "../tenancy";
import { SIGNIN_SLUGS } from "../vertical";
import type { Role } from "../data/types";

import { WS_MAX_AGE, cookieOpts as opts, demoModeOn, safeNext } from "./cookies";
import { logSupport } from "../support-log";
import { stampAdminSession } from "./admin-session";
import { registerAdminSession, revokeAdminSession, revokeAdminSessions } from "./admin-session-store";
import { authRedirectBase } from "../security/origin";
import { isMissingFunction } from "../db/errors";
import { leaveSession, signedInEmail } from "./leave";
import { acceptAllQuietly, listPendingInvitations, type InviteClient } from "./invitations";
const cookieOpts = opts(60 * 60 * 12);
const demoAllowed = demoModeOn;

async function start(raw: Session, next: string | null) {
  const store = await cookies();
  // AUD-070: platform admins get a sign-in time (absolute lifetime) and a server-side session id (revocable).
  const session = stampAdminSession(raw);
  if (session.platformAdmin && !session.demo && session.sid) {
    const sb = await createSupabaseServerClient();
    if (!sb || !(await registerAdminSession(sb, session.sid))) redirect("/admin/login?error=live_admin");
  }
  store.set(SESSION_COOKIE, await signSession(session), cookieOpts);
  store.delete(SUPPORT_COOKIE);
  if (session.platformAdmin) redirect(next?.startsWith("/admin") || next === "/auth/set-password" ? next : "/admin");
  const last = store.get(WS_COOKIE)?.value;
  const m = session.memberships.find((x) => x.ws === last) ?? session.memberships[0];
  if (!m) redirect("/login?error=no_profile");
  store.set(WS_COOKIE, m.ws, opts(WS_MAX_AGE));
  redirect(next ?? HOME_FOR[m.role]);
}

function demoSession(userId: string): Session {
  const u = userById(userId)!;
  return { uid: u.id, name: u.name, email: u.email, demo: true, platformAdmin: !!u.platformAdmin, memberships: membershipsFor(u.id).map((m) => ({ ws: m.workspaceId, role: m.role })), iat: Date.now() };
}

export async function demoLogin(formData: FormData) {
  if (!demoAllowed()) redirect("/login?error=demo_disabled");
  const p = PERSONAS.find((x) => x.key === String(formData.get("persona")));
  if (!p) redirect("/login?error=role");
  await start(demoSession(p.userId), safeNext(formData.get("next")));
}

type Sb = NonNullable<Awaited<ReturnType<typeof createSupabaseServerClient>>>;
const qs = (o: Record<string, string | null | undefined>) => { const p = new URLSearchParams(); for (const [k, v] of Object.entries(o)) if (v) p.set(k, v); const s = p.toString(); return s ? `?${s}` : ""; };

/** Fixed-window throttle (see ./throttle.ts: service-role call, hashed fixed-prefix buckets). Fails open only on infrastructure errors. */
async function throttled(sb: Sb, kind: "login" | "reset", email: string, lim: { perEmail: number; perIp: number; windowS: number }) {
  const ip = clientIp((await headers()).get("x-forwarded-for"));
  return throttledBy(sb as unknown as Parameters<typeof throttledBy>[0], kind, email, ip, lim);
}

/** Best-effort audit row for an authentication event (never blocks, never throws). */
async function authEvent(action: AuthEvent, o: { uid?: string | null; email?: string | null; via?: string } = {}) {
  const h = await headers();
  await recordAuthEvent({ action, ...o, ip: clientIp(h.get("x-forwarded-for")), userAgent: h.get("user-agent") });
}

/** Read the Supabase user + database claims and build the signed cookie payload. Null when nobody is signed in. */
async function loadLiveSession(sb: Sb) {
  const { data: u } = await sb.auth.getUser();
  const user = u.user;
  if (!user) return null;
  const { data: profile } = await sb.from("profiles").select("full_name, is_active").eq("id", user.id).maybeSingle();
  const { data: ws } = await sb.rpc("my_workspaces");
  const memberships = ((ws as { workspace_id: string; role: Role }[] | null) ?? []).map((w) => ({ ws: w.workspace_id, role: w.role }));
  const { data: pa } = await sb.from("platform_admins").select("user_id").eq("user_id", user.id).maybeSingle();
  return { user, inactive: profile?.is_active === false, platformAdmin: !!pa,
    session: buildLiveSession({ uid: user.id, email: user.email ?? "", fullName: profile?.full_name as string | null, platformAdmin: !!pa, memberships }) };
}

/** Common tail of every live sign-in path: profile, membership, MFA gate, then the signed cookie. */
async function finishLiveLogin(sb: Sb, next: string | null, via = "", skipInvites = false) {
  const live = await loadLiveSession(sb);
  if (!live) redirect("/login?error=credentials");
  const { session, platformAdmin } = live;
  if (live.inactive) { await sb.auth.signOut(); redirect("/login?error=inactive"); }
  // AUD-069: an existing user invited to another workspace is never auto-seated; pending invitations (0037) are shown for accept/decline. Empty before 0037.
  const pending = skipInvites ? [] : await listPendingInvitations(sb as unknown as InviteClient);
  if (!session.memberships.length && !platformAdmin && !pending.length) { await sb.auth.signOut(); redirect("/login?error=no_profile"); }
  const step = await mfaGate(sb as unknown as GateClient, platformAdmin);
  if (step !== "none") redirect(`/auth/mfa${qs({ enrol: step === "enrol" ? "1" : null, next, via })}`);
  if (pending.length) redirect(`/auth/invitations${qs({ next, via })}`);
  // Client sign-in links (/g/<slug>) only admit members of that client.
  if (via && !platformAdmin && !session.memberships.some((m) => workspaceById(m.ws)?.tenantId === via)) { await sb.auth.signOut(); redirect(`/g/${via}?error=wrong_tenant`); }
  await touchLastSeen(sb, session.uid);
  await start(session, next);
}

/** "Last seen" on the members list. Own profile row under RLS; never blocks a sign-in. */
async function touchLastSeen(sb: Sb, uid: string) {
  try { await sb.from("profiles").update({ last_seen_at: new Date().toISOString() }).eq("id", uid); } catch { /* best effort */ }
}

export async function passwordLogin(formData: FormData) {
  const email = String(formData.get("email") || "").trim(), password = String(formData.get("password") || "");
  const sb = await createSupabaseServerClient();
  if (!sb) redirect("/login?error=no_backend");
  if (await throttled(sb, "login", email, LOGIN_LIMIT)) redirect("/login?error=throttled");
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error || !data.user) { await authEvent("auth.login.failure", { email }); redirect(`/login?error=${GENERIC_AUTH_ERROR}`); }
  await authEvent("auth.login.success", { uid: data.user.id, email });
  await finishLiveLogin(sb, safeNext(formData.get("next")), String(formData.get("tenant") || ""));
}

/** /admin/login: password, then a 6-digit code (MFA). Demo mode accepts any 6 digits and signs in the Synthan operator. */
export async function adminLogin(formData: FormData) {
  const code = String(formData.get("code") || "");
  if (!TOTP_RE.test(code)) redirect("/admin/login?step=code&error=code");
  const next = safeNext(formData.get("next"));
  const sb = await createSupabaseServerClient();
  if (!sb) {
    if (!demoAllowed()) redirect("/admin/login?error=live_admin");
    await start(demoSession("u-vikram"), next);
    return;
  }
  const email = String(formData.get("email") || "").trim(), password = String(formData.get("password") || "");
  if (demoAllowed() && !password) await start(demoSession("u-vikram"), next);
  if (await throttled(sb, "login", email, LOGIN_LIMIT)) redirect("/admin/login?error=throttled");
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error || !data.user) { await authEvent("auth.login.failure", { email, via: "admin" }); redirect(`/admin/login?step=code&error=${GENERIC_AUTH_ERROR}`); }
  const { data: pa } = await sb.from("platform_admins").select("user_id").eq("user_id", data.user.id).maybeSingle();
  if (!pa) { await sb.auth.signOut(); redirect(`/admin/login?step=code&error=${GENERIC_AUTH_ERROR}`); }
  const { data: factors } = await sb.auth.mfa.listFactors();
  const totp = factors?.totp?.find((f) => f.status === "verified");
  if (!totp) redirect(`/auth/mfa${qs({ enrol: "1", next })}`);
  if (!(await totpAttemptAllowed(totp.id))) { await authEvent("auth.mfa.failure", { uid: data.user.id, email, via: "admin" }); await sb.auth.signOut(); redirect("/admin/login?error=throttled"); }
  const { error: mfaErr } = await sb.auth.mfa.challengeAndVerify({ factorId: totp.id, code });
  if (mfaErr) { await authEvent("auth.mfa.failure", { uid: data.user.id, email, via: "admin" }); await sb.auth.signOut(); redirect("/admin/login?step=code&error=code"); }
  await authEvent("auth.login.success", { uid: data.user.id, email, via: "admin" });
  await finishLiveLogin(sb, next);
}

/** Verify the 6-digit code for an existing or just-enrolled TOTP factor, then issue the session cookie. */
export async function verifyMfa(formData: FormData) {
  const factorId = String(formData.get("factorId") || ""), code = String(formData.get("code") || "");
  const next = safeNext(formData.get("next")), via = String(formData.get("via") || "");
  const back = (error: string) => `/auth/mfa${qs({ enrol: formData.get("enrol") ? "1" : null, next, via, error })}`;
  const sb = await createSupabaseServerClient();
  if (!sb) redirect("/login?error=no_backend");
  if (!factorId || !TOTP_RE.test(code)) redirect(back("code"));
  if (!(await totpAttemptAllowed(factorId))) { await authEvent("auth.mfa.failure"); redirect(back("throttled")); }
  const { error } = await sb.auth.mfa.challengeAndVerify({ factorId, code });
  if (error) { await authEvent("auth.mfa.failure"); redirect(back("code")); }
  await authEvent("auth.mfa.success");
  await finishLiveLogin(sb, next, via);
}

/** Forgot password. Always answers the same way, whether or not the address has an account. */
export async function requestPasswordReset(formData: FormData) {
  const email = String(formData.get("email") || "").trim();
  const sb = await createSupabaseServerClient();
  if (!sb) redirect("/login?error=no_backend");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) redirect("/auth/reset?error=email");
  if (!(await throttled(sb, "reset", email, RESET_LIMIT))) {
    // AUD-070 (SEC-033): the link base comes from APP_BASE_URL, never from request headers. No safe base = no redirectTo (Supabase Site URL applies).
    const base = authRedirectBase(process.env, (await headers()).get("host"));
    const res = await sb.auth.resetPasswordForEmail(email, base ? { redirectTo: `${base}/auth/callback?next=/auth/set-password` } : undefined);
    // The answer stays the same (a send limit is only reported for real accounts); the log is where an operator sees it.
    if (res?.error) console.warn(`[auth-reset] reset email not sent: ${res.error.code ?? res.error.status ?? "error"}`);
  }
  redirect("/auth/reset?sent=1");
}

/** A link is only used over another session when the person pressed "sign out and continue" (switch=1). */
async function takeOver(sb: Sb, formData: FormData): Promise<Sb["auth"]> {
  if (!(await signedInEmail())) return sb.auth;
  if (String(formData.get("switch") || "") !== "1") redirect("/auth/accept-invite?link=expired");
  await leaveSession();
  return (await createSupabaseServerClient())!.auth;
}

/** Sign this browser out, then open the still unused email link. */
export async function signOutAndContinue(formData: FormData) {
  const then = safeNext(formData.get("then"));
  if (!then?.startsWith("/auth/callback?")) redirect("/auth/accept-invite?link=expired");
  await leaveSession();
  redirect(then);
}

/** Invite and recovery links land on a page that posts here, so mail scanners that prefetch the link cannot burn the token. */
export async function acceptInvite(formData: FormData) {
  const token_hash = String(formData.get("token_hash") || ""), type = String(formData.get("type") || "invite");
  const sb = await createSupabaseServerClient();
  if (!sb) redirect("/login?error=no_backend");
  const t = (["invite", "recovery", "signup", "email"] as const).find((x) => x === type);
  if (!token_hash || !t) redirect("/auth/accept-invite?link=expired");
  const client = await takeOver(sb, formData);
  const { error } = await client.verifyOtp({ token_hash, type: t });
  if (error) redirect("/auth/accept-invite?link=expired");
  if (t === "invite") await acceptAllQuietly(sb as unknown as InviteClient); // the emailed token proves this address (no-op before 0037)
  redirect(`/auth/set-password${qs({ next: safeNext(formData.get("next")) })}`);
}

/** The implicit-flow twin of acceptInvite: the invite link returned a session in the URL fragment (see auth/accept-invite). */
export async function acceptInviteSession(formData: FormData) {
  const access_token = String(formData.get("access_token") || ""), refresh_token = String(formData.get("refresh_token") || "");
  const sb = await createSupabaseServerClient();
  if (!sb) redirect("/login?error=no_backend");
  if (!access_token || !refresh_token) redirect("/auth/accept-invite?link=expired");
  const client = await takeOver(sb, formData);
  const { data, error } = await client.setSession({ access_token, refresh_token });
  if (error || !data.user) redirect("/auth/accept-invite?link=expired");
  // An invited account, or one that was sent a set-password link within the last day (Resend on the Members page).
  if (!data.user.invited_at && !(Date.now() - Date.parse(data.user.recovery_sent_at ?? "") < 86_400_000)) { await leaveSession(); redirect("/auth/accept-invite?link=expired"); }
  await acceptAllQuietly(sb as unknown as InviteClient);
  redirect("/auth/set-password");
}

/** Blame the password only when Supabase says the password is the problem. */
function passwordSaveError(e: { code?: string; status?: number }): "common" | "same" | "session" | "failed" {
  if (e.code === "weak_password") return "common";
  if (e.code === "same_password") return "same";
  if (e.code === "session_not_found" || e.code === "session_expired" || e.status === 401) return "session";
  return "failed";
}

/** Set (or reset) the password for the signed-in invite/recovery user, then continue into the workspace. */
export async function setPassword(formData: FormData) {
  const pw = String(formData.get("password") || ""), confirm = String(formData.get("confirm") || "");
  const next = safeNext(formData.get("next"));
  const sb = await createSupabaseServerClient();
  if (!sb) redirect("/login?error=no_backend");
  const { data: u } = await sb.auth.getUser();
  if (!u.user) redirect("/login?error=link");
  if (await needsStepUp(sb)) redirect(SET_PASSWORD_STEP_UP);
  const problem = passwordProblem(pw, confirm, { email: u.user.email });
  if (problem) redirect(`/auth/set-password${qs({ error: problem, next })}`);
  const { error } = await sb.auth.updateUser({ password: pw });
  if (error) redirect(`/auth/set-password${qs({ error: passwordSaveError(error), next })}`);
  await finishLiveLogin(sb, next);
}

/** Exposed to /auth/callback and /auth/refresh. */
export async function completeLogin(next: string | null) {
  const sb = await createSupabaseServerClient();
  if (!sb) redirect("/login?error=no_backend");
  await finishLiveLogin(sb, safeNext(next)); // exported from a 'use server' module = callable endpoint: never trust `next` (AUD-070)
}

/** Decline / not now on the invitation page: carry on without accepting (no workspace means signed out). */
export async function continueAfterInvites(next: string | null, via: string) {
  const sb = await createSupabaseServerClient();
  if (!sb) redirect("/login?error=no_backend");
  await finishLiveLogin(sb, safeNext(next), via, true);
}

/** After accepting: re-read memberships, re-sign the cookie and select the accepted workspace. Returns the path to open, or null. */
export async function switchIntoWorkspace(workspaceId: string | null, next: string | null): Promise<string | null> {
  const sb = await createSupabaseServerClient();
  if (!sb) return null;
  const live = await loadLiveSession(sb);
  if (!live || live.inactive) return null;
  if ((await mfaGate(sb as unknown as GateClient, live.platformAdmin)) !== "none") return null;
  const m = live.session.memberships.find((x) => x.ws === workspaceId) ?? live.session.memberships[0];
  if (!m) return null;
  const store = await cookies();
  store.set(SESSION_COOKIE, await signSession(stampAdminSession(live.session)), cookieOpts);
  store.delete(SUPPORT_COOKIE);
  store.set(WS_COOKIE, m.ws, opts(WS_MAX_AGE));
  return safeNext(next) ?? HOME_FOR[m.role];
}

/** Re-sign the cookie from the current Supabase session (called on refresh); keeps the user where they were. */
export async function refreshSession(rawNext: string | null) {
  const next = safeNext(rawNext);
  const store = await cookies();
  const prev = await verifySession(store.get(SESSION_COOKIE)?.value);
  const sb = await createSupabaseServerClient();
  if (!prev || prev.demo || !sb) redirect(next ?? "/");
  const live = await loadLiveSession(sb);
  if (!live || live.inactive || (!live.session.memberships.length && !live.platformAdmin)) { store.delete(SESSION_COOKIE); redirect("/login?error=revoked"); }
  // A cookie issued before MFA became mandatory (or before a role change) is not honoured past a refresh without AAL2.
  const step = await mfaGate(sb as unknown as GateClient, live.platformAdmin);
  if (step !== "none") redirect(`/auth/mfa${qs({ enrol: step === "enrol" ? "1" : null, next })}`);
  store.set(SESSION_COOKIE, await signSession(reSign(prev, { platformAdmin: live.platformAdmin, memberships: live.session.memberships, fullName: live.session.name })), cookieOpts);
  redirect(next ?? "/");
}

export async function logout() {
  const store = await cookies();
  const s = await verifySession(store.get(SESSION_COOKIE)?.value);
  const sup = await verifySupport(store.get(SUPPORT_COOKIE)?.value);
  const sb = await createSupabaseServerClient();
  // Logging out ends any open support session (RPC in live mode; audit entry in both).
  if (s && sup) {
    if (!s.demo) await sb?.rpc("end_support_session", { p_workspace_id: sup.ws });
    logSupport({ admin: s.name, ws: sup.ws, action: "support_ended" });
  }
  if (sb && s?.sid) await revokeAdminSession(sb, s.sid); // a stolen copy of the cookie dies with this sign-out (AUD-070)
  if (sb) await sb.auth.signOut();
  const wasAdmin = s?.platformAdmin;
  const tid = tenantOf(store.get(WS_COOKIE)?.value ?? "")?.id;
  for (const c of store.getAll()) if (isAppCookie(c.name)) store.delete(c.name); // gcrm_session, gcrm_ws, gcrm_support, gcrm_cfg_*
  // Clients return to their own branded link, not the internal hub.
  redirect(wasAdmin ? "/admin/login?signed_out=1" : tid && (SIGNIN_SLUGS as readonly string[]).includes(tid) && tid !== "lawsome" ? `/g/${tid}?signed_out=1` : "/login?signed_out=1");
}

/** "Sign out everywhere" for the signed-in platform admin: ends every registered admin session (AUD-070). */
export async function revokeMyAdminSessions() {
  const store = await cookies();
  const s = await verifySession(store.get(SESSION_COOKIE)?.value);
  if (!s?.platformAdmin) redirect("/forbidden?page=/admin");
  if (!s.demo) { const sb = await createSupabaseServerClient(); if (sb) await revokeAdminSessions(sb); }
  for (const c of store.getAll()) if (isAppCookie(c.name)) store.delete(c.name);
  redirect("/admin/login?error=revoked");
}

export async function switchWorkspace(wsId: string) {
  const store = await cookies();
  const s = await verifySession(store.get(SESSION_COOKIE)?.value);
  let m = s?.memberships.find((x) => x.ws === wsId);
  // Real sessions re-validate against my_workspaces() on every switch (cookie claims are routing hints only).
  if (s && !s.demo) {
    const sb = await createSupabaseServerClient();
    const { data } = sb ? await sb.rpc("my_workspaces") : { data: null };
    const live = ((data as { workspace_id: string; role: Role }[] | null) ?? []).find((w) => w.workspace_id === wsId);
    m = live ? { ws: live.workspace_id, role: live.role } : undefined;
  }
  if (!s || !m) redirect("/forbidden?page=/workspace");
  store.set(WS_COOKIE, wsId, opts(WS_MAX_AGE));
  redirect(HOME_FOR[m.role]);
}

/** start_support_session(): typed reason (20+ chars), mode, 15/30/60 min. Logged to the platform audit log. */
export async function startSupport(formData: FormData) {
  const store = await cookies();
  const s = await verifySession(store.get(SESSION_COOKIE)?.value);
  if (!s?.platformAdmin) redirect("/forbidden?page=/admin");
  const ws = String(formData.get("ws")), reason = String(formData.get("reason") || "").trim();
  const mode = formData.get("mode") === "read_write" ? "read_write" : "read_only";
  const mins = [15, 30, 60].includes(Number(formData.get("minutes"))) ? Number(formData.get("minutes")) : 30;
  if (!workspaceById(ws) || reason.length < 20) redirect(`/admin/support?ws=${ws}&error=reason`);
  if (mode === "read_write" && String(formData.get("reason2") || "").trim().length < 10) redirect(`/admin/support?ws=${ws}&error=reason2`);
  if (!s.demo) {
    const sb = await createSupabaseServerClient();
    const reasonRw = String(formData.get("reason2") || "").trim();
    let { error } = sb ? await sb.rpc("start_support_session", { p_workspace_id: ws, p_mode: mode, p_reason: reason, p_minutes: mins, ...(mode === "read_write" ? { p_reason_rw: reasonRw } : {}) }) : { error: { message: "no client" } as { code?: string; message?: string } };
    // Migration 0037 adds p_reason_rw; before it is applied the function does not exist in that shape: repeat in the old shape.
    if (sb && mode === "read_write" && error && isMissingFunction(error)) ({ error } = await sb.rpc("start_support_session", { p_workspace_id: ws, p_mode: mode, p_reason: `${reason} | read-write: ${reasonRw}`.slice(0, 500), p_minutes: mins }));
    if (error) redirect(`/admin/support?ws=${ws}&error=rpc`);
  }
  logSupport({ admin: s.name, ws, action: "support_started", mode, reason, minutes: mins });
  store.set(SUPPORT_COOKIE, await sign({ ws, mode, reason, admin: s.name.split(" ")[0], endsAt: Date.now() + mins * 60e3, iat: Date.now() }), opts(mins * 60));
  redirect("/");
}
export async function endSupport() {
  const store = await cookies();
  const s = await verifySession(store.get(SESSION_COOKIE)?.value);
  const sup = await verifySupport(store.get(SUPPORT_COOKIE)?.value);
  if (s && sup) {
    if (!s.demo) { const sb = await createSupabaseServerClient(); await sb?.rpc("end_support_session", { p_workspace_id: sup.ws }); }
    logSupport({ admin: s.name, ws: sup.ws, action: "support_ended" });
  }
  store.delete(SUPPORT_COOKIE);
  redirect("/admin?support=ended");
}
