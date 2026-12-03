import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, SUPPORT_COOKIE, WS_COOKIE, signSession, verifySession, verifySupport } from "./lib/auth/session";
import { adminSessionState } from "./lib/auth/admin-session";
import { originAllowed } from "./lib/security/origin";
import { HOME_FOR, ROLE_LABEL, accessFor, isKnownPath, isSelfAuthorised } from "./lib/auth/roles";
import { resolveHint } from "./lib/auth/context";
import { isAdminRoute } from "./lib/auth/route-manifest";
import { WS_MAX_AGE, cookieOpts } from "./lib/auth/cookies";
import { moduleForPath } from "./lib/vertical-routes";
import { cfgCookieName, decodeCfgCookie } from "./lib/config/cookie-codec";
import { resolveEffective } from "./lib/config/resolve-pure";
import { refreshSupabaseCookies } from "./lib/supabase/middleware-refresh";

const PUBLIC = ["/login", "/admin/login"];

export async function middleware(req: NextRequest) {
  const { pathname, search, searchParams } = req.nextUrl;
  // AUD-070: a state-changing request (every Server Action, any write under /admin) must carry an Origin that matches
  // this site. Next only warns when Origin is missing; SameSite=Lax was the sole CSRF barrier. /unsubscribe/<token> is
  // exempt: mail clients POST RFC 8058 one-click unsubscribes with no Origin and the signed token is the credential.
  const isAdminArea = pathname === "/admin" || pathname.startsWith("/admin/");
  if (req.method !== "GET" && req.method !== "HEAD" && (req.headers.has("next-action") || isAdminArea) && !pathname.startsWith("/unsubscribe/")) {
    const ok = originAllowed({ method: req.method, origin: req.headers.get("origin"), host: req.headers.get("host"), forwardedHost: req.headers.get("x-forwarded-host"), appBaseUrl: process.env.APP_BASE_URL });
    if (!ok) return new NextResponse("Forbidden: missing or mismatched Origin.", { status: 403 });
  }
  const session = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);
  const isAdminPath = pathname === "/admin" || pathname.startsWith("/admin/");
  // RSC requests (Link prefetch / client navigation) to a route this role cannot open get an empty 204: no payload
  // and no browser console error. A non-RSC response makes the router fall back to a full load, which then
  // renders the 403 page.
  // Next strips the RSC/_rsc markers before middleware; router fetches still carry `next-url` and are not documents.
  const isPrefetch = req.headers.has("next-url") && req.headers.get("sec-fetch-dest") !== "document";
  const forbid = (page: string, role = "") => {
    if (isPrefetch) return new NextResponse(null, { status: 204 });
    const url = new URL("/forbidden", req.url); url.searchParams.set("page", page); if (role) url.searchParams.set("role", role);
    return NextResponse.rewrite(url, { status: 403 });
  };

  const isClientLink = pathname.startsWith("/g/");
  // /auth/* (invite, reset, set-password, MFA, callback) must be reachable before a gcrm_session exists; each page checks Supabase itself.
  if (pathname.startsWith("/auth/") || pathname.startsWith("/unsubscribe/") || pathname.startsWith("/privacy/") || pathname.startsWith("/legal/") || pathname.startsWith("/docs/")) return NextResponse.next();   // /unsubscribe/<token>: public, signed link in every email (T038); /privacy/<workspace>: public notice and DPDP request form (T052); /docs/api: public API reference (T063); /legal/*: platform privacy, terms, data deletion (AUD-011)
  if (PUBLIC.includes(pathname) || isClientLink) {
    if (session && (pathname === "/login" || isClientLink) && !session.platformAdmin) return NextResponse.redirect(new URL("/", req.url));
    if (session && pathname === "/admin/login" && session.platformAdmin) return NextResponse.redirect(new URL("/admin", req.url));
    return NextResponse.next();
  }
  if (!session) {
    const url = new URL(isAdminPath ? "/admin/login" : "/login", req.url);
    if (pathname !== "/" && pathname !== "/admin") url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  // Platform admins: 30-minute idle timeout (sliding, each request re-signs) AND an absolute lifetime from sign-in (AUD-070).
  // The server-side session id (sid) is checked against platform_admin_sessions on every /admin render and action (platformCtx).
  if (session.platformAdmin) {
    const state = adminSessionState(session);
    if (state !== "ok") {
      const res = NextResponse.redirect(new URL(`/admin/login?error=${state}`, req.url));
      res.cookies.delete(SESSION_COOKIE); res.cookies.delete(SUPPORT_COOKIE);
      return res;
    }
  }
  const touch = async (res: NextResponse) => {
    if (session.platformAdmin) res.cookies.set(SESSION_COOKIE, await signSession({ ...session, iat: Date.now() }), cookieOpts(60 * 60 * 12));
    return res;
  };
  // An /admin URL that is no route is a 404 for everyone signed in (AUD-154); a real console route is a 403 for anyone but a platform admin.
  if (isAdminPath) return !isAdminRoute(pathname) || session.platformAdmin ? touch(NextResponse.next()) : forbid("/admin");
  if (pathname === "/forbidden") return NextResponse.next();

  // Deep link with ?ws=: switch if member, 403 otherwise.
  const wsParam = searchParams.get("ws");
  if (wsParam && !session.platformAdmin) {
    if (!session.memberships.some((m) => m.ws === wsParam)) return forbid("/workspace");
    const clean = new URL(req.url); clean.searchParams.delete("ws");
    const res = NextResponse.redirect(clean);
    res.cookies.set(WS_COOKIE, wsParam, cookieOpts(WS_MAX_AGE));
    return res;
  }

  const support = session.platformAdmin ? await verifySupport(req.cookies.get(SUPPORT_COOKIE)?.value) : null;
  // Edge-safe: cookie hints only, no DB call. requireActive() loads my_workspaces() and enforces for real sessions.
  const active = resolveHint(session, req.cookies.get(WS_COOKIE)?.value, support);
  if (!active) return NextResponse.redirect(new URL(session.platformAdmin ? "/admin" : "/login?error=no_profile", req.url));
  if (pathname === "/" && HOME_FOR[active.role] !== "/") return NextResponse.redirect(new URL(HOME_FOR[active.role], req.url));
  // Custom-object pages (/o/<key>) are authorised per object by the page itself (obj:<key>.read through the authz engine); the legacy page matrix has no entry for them.
  // /import is not in the legacy matrix either: the page asserts leads.import itself and shows a denied state.
  const selfAuthorised = isSelfAuthorised(pathname);
  // /billing is a common guess for the billing page: send people to the real one instead of a dead end.
  if (pathname === "/billing") return NextResponse.redirect(new URL("/settings/billing", req.url));
  // A URL that matches no route is a 404 for everyone, not a role 403 (the framework renders the not-found page). "Matches a route" is read
  // from the generated route manifest (AUD-154), not guessed from a prefix.
  if (!isKnownPath(pathname)) return touch(NextResponse.next());
  if (!selfAuthorised && !accessFor(active.role, pathname)) return forbid(pathname, ROLE_LABEL[active.role]);
  // Module switches (tenant config) are enforced here, server-side, as well as hidden in the nav.
  const mod = moduleForPath(pathname);
  // Demo sessions keep config in a signed cookie, which the edge can read; real sessions are checked in requireActive().
  const cfgCookie = mod && session.demo && active.demoTenantId ? await decodeCfgCookie(active.demoTenantId!, req.cookies.get(cfgCookieName(active.demoTenantId!))?.value) : null;
  if (mod && session.demo && resolveEffective(active.demoTenantId ?? "", cfgCookie?.ovr).modules[mod] === false) {
    if (isPrefetch) return new NextResponse(null, { status: 204 });
    const url = new URL("/forbidden", req.url); url.searchParams.set("page", pathname); url.searchParams.set("off", "1");
    return NextResponse.rewrite(url, { status: 403 });
  }
  // Real sessions: renew an expired Supabase token here, the only place before render that can store it.
  const renewed = session.demo ? [] : await refreshSupabaseCookies(req);
  // Pass the path to server components (requireActive uses it for the module guard).
  const fwd = new Headers(req.headers); fwd.set("x-pathname", pathname);
  const res = NextResponse.next({ request: { headers: fwd } });
  renewed.forEach((c) => res.cookies.set(c.name, c.value, c.options));
  return touch(res);
}

export const config = { matcher: ["/((?!_next/|api/|icon|favicon|.*\\.(?:png|svg|jpg|ico|woff2?)$).*)"] };
