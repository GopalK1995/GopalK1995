// Builds the UI authorisation matrix (AUD-154): every route x every actor, by calling the REAL src/middleware.ts with a signed demo
// session (the route guard), then applying the in-page gate (authz/page-gate.ts) and reading the access letter (accessFor).
// Nothing here is a table of expected answers: a cell is whatever the guards do.
import { NextRequest } from "next/server";
import { middleware } from "../../../middleware";
import { SESSION_COOKIE, WS_COOKIE, signSession, type Session } from "../../auth/session";
import { OPEN_PATHS, ROLES, accessFor, isSelfAuthorised, matrixKeyFor } from "../../auth/roles";
import { ADMIN_ROUTES, APP_ROUTES, HANDLER_ROUTES, OPEN_ROUTES, sampleUrl } from "../../auth/route-manifest";
import { pageGateOf, pageOpensFor } from "../page-gate";
import type { Role } from "../../data/types";
import { assertsPerm, routeSource } from "./_route-scan";

export type Actor = Role | "platform_admin";
export const ACTORS: Actor[] = [...ROLES, "platform_admin"];
export const ACTOR_LABEL: Record<Actor, string> = { owner: "Owner", sales_manager: "Sales Manager", sales_rep: "Sales Rep", marketing: "Marketing", data: "Data", viewer: "Viewer", platform_admin: "Platform admin" };

export type Cell =
  | { s: "allowed" }                      // F: full access
  | { s: "own" }                          // E: own / assigned records
  | { s: "read-only" }                    // R
  | { s: "masked" }                       // M: aggregates, personal data masked
  | { s: "open" }                         // public or every signed-in actor
  | { s: "self" }                         // route authorises itself per object / per action
  | { s: "in-page-denied" }               // middleware lets it through, the page shows its denied state (HTTP 200)
  | { s: "forbidden" }                    // middleware 403
  | { s: "redirected"; to: string }
  | { s: "not-found" };
export type CellKind = Cell["s"];

export type Row = {
  route: string; area: "app" | "admin" | "open"; handler: boolean;
  /** Who guards the route: the page matrix key, "open", "self-authorised", "platform admin session" or "public". null = nothing found. */
  guard: string | null;
  /** The permission the page itself asserts after the middleware (found in its source), or null. */
  inPage: string | null;
  cells: Record<Actor, Cell>;
};

const NOW = Date.now();
function sessionFor(actor: Actor): Session {
  if (actor === "platform_admin") return { uid: "u-vikram", name: "Platform", email: "p@x.test", demo: true, platformAdmin: true, memberships: [], iat: NOW, aiat: NOW, sid: "00000000-0000-4000-8000-000000000000" };
  return { uid: "u-test", name: actor, email: "t@x.test", demo: true, platformAdmin: false, memberships: [{ ws: "lawsome-tn", role: actor }], iat: NOW };
}
const cookieCache = new Map<Actor, string>();
async function cookieFor(actor: Actor) {
  let c = cookieCache.get(actor);
  if (!c) { c = `${SESSION_COOKIE}=${await signSession(sessionFor(actor))}; ${WS_COOKIE}=lawsome-tn`; cookieCache.set(actor, c); }
  return c;
}

/** What the real middleware does with a GET for this path. null actor = signed out. */
export async function probe(actor: Actor | null, pathname: string): Promise<{ kind: "next" } | { kind: "redirect"; to: string } | { kind: "forbidden" } | { kind: "other"; status: number }> {
  const headers = new Headers();
  if (actor) headers.set("cookie", await cookieFor(actor));
  const res = await middleware(new NextRequest(`http://localhost${pathname}`, { headers }));
  const loc = res.headers.get("location");
  if (loc) { const u = new URL(loc); return { kind: "redirect", to: u.pathname + u.search }; }
  if (res.headers.get("x-middleware-rewrite")?.includes("/forbidden") && res.status === 403) return { kind: "forbidden" };
  if (res.headers.get("x-middleware-next") === "1") return { kind: "next" };
  return { kind: "other", status: res.status };
}

const LETTER: Record<string, Cell> = { F: { s: "allowed" }, E: { s: "own" }, R: { s: "read-only" }, M: { s: "masked" } };

async function cellFor(actor: Actor, route: string, area: Row["area"]): Promise<Cell> {
  const url = sampleUrl(route);
  const p = await probe(actor, url);
  if (p.kind === "redirect") return { s: "redirected", to: p.to };
  if (p.kind === "forbidden") return { s: "forbidden" };
  if (p.kind === "other") throw new Error(`unexpected middleware answer ${p.status} for ${actor} ${url}`);
  if (area !== "app") return { s: "open" };   // admin: next() only for platform admins; open: next() for everyone
  if (actor === "platform_admin") return { s: "open" };
  const role = actor as Role;
  if (!pageOpensFor(role, url)) return { s: "in-page-denied" };
  if (isSelfAuthorised(url)) return { s: "self" };
  const letter = accessFor(role, url);
  if (!letter) throw new Error(`middleware let ${role} through ${url} but the matrix has no access letter`);
  return OPEN_PATHS.includes(url) ? { s: "open" } : LETTER[letter];
}

/** Which guard covers an app route, and which in-page assertion the source really contains. */
export function guardOf(route: string, source: string = routeSource(route)): { guard: string | null; inPage: string | null } {
  const url = sampleUrl(route);
  const g = pageGateOf(url);
  let inPage: string | null = null;
  if (g.perm && assertsPerm(source, g.perm)) inPage = g.perm + (g.rolesOnly ? ` + role ${g.rolesOnly.join("/")}` : "");
  if (isSelfAuthorised(url)) {
    // A self-authorised route has no middleware gate, so it must assert something itself: its permission, or an object read check.
    const obj = url.startsWith("/o/") && /objPerm|obj:|\.can\(\s*["']read["']/.test(source);
    return { guard: inPage || obj ? "self-authorised" : null, inPage: inPage ?? (obj ? "obj:<key>.read" : null) };
  }
  if (OPEN_PATHS.includes(url)) return { guard: "open to every signed-in role", inPage };
  const key = matrixKeyFor(url);
  return { guard: key ? `page matrix ${key}` : null, inPage };
}

export async function buildMatrix(): Promise<Row[]> {
  const all: { route: string; area: Row["area"] }[] = [
    ...APP_ROUTES.map((route) => ({ route, area: "app" as const })),
    ...ADMIN_ROUTES.map((route) => ({ route, area: "admin" as const })),
    ...OPEN_ROUTES.map((route) => ({ route, area: "open" as const })),
  ];
  const rows: Row[] = [];
  for (const { route, area } of all) {
    const cells = {} as Record<Actor, Cell>;
    for (const a of ACTORS) cells[a] = await cellFor(a, route, area);
    const g = area === "app" ? guardOf(route) : { guard: area === "admin" ? (route === "/admin/login" ? "public" : "platform admin session") : "public", inPage: null };
    rows.push({ route, area, handler: HANDLER_ROUTES.includes(route), guard: g.guard, inPage: g.inPage, cells });
  }
  return rows;
}
