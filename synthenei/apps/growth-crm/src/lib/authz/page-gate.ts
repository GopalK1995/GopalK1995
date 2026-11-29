// The in-page gate of a route (AUD-154): what a page asserts itself after the middleware has let the request through.
// Middleware answers "may this role open the route at all" (accessFor, the legacy page matrix; a 403 page). Many pages then show a
// denied state (HTTP 200) when the role lacks the permission the page asserts. This module is the one place that says which
// permission that is, so the sidebar, the 403 explanation and the generated matrix (docs/AUTHZ-MATRIX.md) agree.
import type { Role } from "../data/types";
import { PAGE_GATED_KEYS, PAGE_PERMISSION, PAGE_ROLE_ONLY, pagePermission } from "./pages";
import { systemGrants } from "./system-grants";

export type PageGate = { /** Matching PAGE_PERMISSION key when the page asserts its permission itself, else null. */ key: string | null; perm: string | null; rolesOnly: readonly string[] | null };
/** The in-page gate for this URL: the permission (and optional role restriction) the page asserts. perm null = the page has no in-page gate. */
export function pageGateOf(pathname: string): PageGate {
  const key = Object.keys(PAGE_PERMISSION).filter((k) => k !== "/" && (pathname === k || pathname.startsWith(k + "/"))).sort((a, b) => b.length - a.length)[0] ?? null;
  const gated = key !== null && PAGE_GATED_KEYS.includes(key);
  const roleKey = Object.keys(PAGE_ROLE_ONLY).find((k) => pathname === k || pathname.startsWith(k + "/"));
  return { key: gated ? key : null, perm: gated ? (pagePermission(pathname) ?? null) : null, rolesOnly: roleKey ? PAGE_ROLE_ONLY[roleKey] : null };
}
/**
 * True when the page would render for this system role rather than show its denied state. Object pages (obj:<key>.read) are decided per
 * object by the page, not by the system role, so they are not judged here.
 */
export function pageOpensFor(role: Role, pathname: string): boolean {
  const g = pageGateOf(pathname);
  if (g.rolesOnly && !g.rolesOnly.includes(role)) return false;
  if (!g.perm) return true;
  return (systemGrants(role)[g.perm]?.scope ?? "none") !== "none";
}
