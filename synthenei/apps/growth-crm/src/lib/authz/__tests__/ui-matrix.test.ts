// @vitest-environment node
// UI authorisation matrix (AUD-154): every route x every role, taken from the real middleware, the page gates and the nav.
//   regenerate the files:  node scripts/gen-ui-authz-matrix.mjs     (sets UPDATE_AUTHZ_MATRIX=1)
//   check without writing: node scripts/gen-ui-authz-matrix.mjs --check
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { ADMIN_ROUTES, APP_ROUTES, HANDLER_ROUTES, OPEN_ROUTES, isAppRoute, sampleUrl } from "../../auth/route-manifest";
import { PAGE_ACCESS, ROLES, isKnownPath } from "../../auth/roles";
import { NAV, SETTINGS_NAV, mobileNavFor, navFor, settingsLinksFor } from "../../../components/shell/nav";
import { PAGE_GATED_KEYS, PAGE_PERMISSION, pagePermission } from "../pages";
import { pageGateOf } from "../page-gate";
import { ACTORS, ACTOR_LABEL, buildMatrix, guardOf, probe, type Actor, type Cell, type Row } from "./_ui-matrix";
import { assertsPerm, routeSource } from "./_route-scan";

const APP_DIR = resolve(__dirname, "../../..");              // src/
const ROOT = resolve(APP_DIR, "..");                          // apps/growth-crm
const DOC = join(ROOT, "docs/AUTHZ-MATRIX.md");
const FIXTURE = join(ROOT, "cypress/fixtures/authz-ui-matrix.json");
const UPDATE = process.env.UPDATE_AUTHZ_MATRIX === "1";
const lf = (t: string) => t.split("\r").join("");

/** Routes that a role can open but that the sidebar, the settings list and the mobile bar deliberately do not link, with the reason. */
const ORPHAN_ALLOWLIST: Record<string, string> = {
  "/forbidden": "the 403 page itself; middleware rewrites to it",
  "/notifications": "opened from the header bell, not the sidebar (AUD-046)",
  "/profile": "opened from the user menu",
  "/onboarding": "first-run flow, redirected to, not browsed",
  "/settings/privacy/retention": "a tab inside Privacy requests (PrivacyNav)",
  "/settings/privacy/breaches": "a tab inside Privacy requests (PrivacyNav), owner only",
};
/** Links the nav may show that are not manifest routes of their own: custom-object pages are listed per tenant on the server. */
const isObjectLink = (h: string) => h.startsWith("/o/");

let rows: Row[];
const cell = (route: string, a: Actor) => rows.find((r) => r.route === route)!.cells[a];
beforeAll(async () => { rows = await buildMatrix(); }, 120_000);

const OPENS: Cell["s"][] = ["allowed", "own", "read-only", "masked", "open", "self"];
const opens = (c: Cell) => OPENS.includes(c.s);

// ---------------------------------------------------------------------------------------------------- the route tree
function treeRoutes(): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const n of readdirSync(dir)) {
      const p = join(dir, n);
      if (statSync(p).isDirectory()) { walk(p); continue; }
      if (n !== "page.tsx" && n !== "route.ts") continue;
      const segs = relative(join(APP_DIR, "app"), dir).split(sep).filter((s) => !/^\(.*\)$/.test(s));
      if (segs[0] === "api") continue;
      out.push("/" + segs.join("/"));
    }
  };
  walk(join(APP_DIR, "app"));
  return out.sort();
}

describe("route manifest", () => {
  it("lists exactly the pages and download handlers under src/app (run scripts/gen-ui-authz-matrix.mjs after adding a route)", () => {
    expect([...APP_ROUTES, ...ADMIN_ROUTES, ...OPEN_ROUTES].sort()).toEqual(treeRoutes());
    for (const h of HANDLER_ROUTES) expect([...APP_ROUTES, ...ADMIN_ROUTES, ...OPEN_ROUTES]).toContain(h);
  });
  it("the matrix has one row per route and one cell per role (6 tenant roles + platform admin)", () => {
    expect(rows.length).toBe(APP_ROUTES.length + ADMIN_ROUTES.length + OPEN_ROUTES.length);
    expect(ACTORS).toEqual([...ROLES, "platform_admin"]);
    for (const r of rows) expect(Object.keys(r.cells).sort()).toEqual([...ACTORS].sort());
  });
});

// ---------------------------------------------------------------------------------------------------- guards exist
describe("every route has a guard", () => {
  it("each workspace route is guarded by the page matrix, is open on purpose, or authorises itself in its own source", () => {
    const unguarded = rows.filter((r) => r.area === "app" && !r.guard).map((r) => r.route);
    expect(unguarded, "routes with no guard").toEqual([]);
  });
  it("the check can fail: a route with no matrix key, not open and not asserting anything is reported", () => {
    expect(guardOf("/o/[key]", "export default function Page() { return null; }").guard).toBeNull();
    expect(guardOf("/leads", "").guard).toBe("page matrix /leads");
    expect(guardOf("/import", "const ok = can(p, \"leads.import\");").guard).toBe("self-authorised");
    expect(guardOf("/import", "").guard).toBeNull();
  });
  it("no workspace route is dead: some role can open each one", () => {
    const dead = rows.filter((r) => r.area === "app" && !ROLES.some((role) => opens(r.cells[role]))).map((r) => r.route);
    expect(dead, "routes no role can open (middleware 403 for everyone)").toEqual([]);
  });
  it("every in-page gate PAGE_PERMISSION describes is real, and no unlisted page asserts its mapped permission (both directions)", () => {
    const wrong: string[] = [];
    for (const route of APP_ROUTES) {
      const url = sampleUrl(route), perm = pagePermission(url);
      if (!perm || perm.startsWith("obj:")) continue;
      // Pages governed by a page-matrix key are pinned to the grants by sql-parity.test.ts, so an extra assert there is redundant, not a missed gate.
      const pk = Object.keys(PAGE_PERMISSION).filter((k) => k !== "/" && (url === k || url.startsWith(k + "/"))).sort((a, b) => b.length - a.length)[0] ?? "/";
      if (pk === "/" || pk === "/contacts" || pk in PAGE_ACCESS) continue;
      const gated = pageGateOf(url).perm !== null, asserted = assertsPerm(routeSource(route), perm);
      if (gated && !asserted) wrong.push(`${route}: listed as gated on ${perm} but the source never asserts it`);
      if (!gated && asserted) wrong.push(`${route}: asserts ${perm} but is missing from PAGE_GATED_KEYS`);
    }
    for (const k of PAGE_GATED_KEYS) if (!PAGE_PERMISSION[k]) wrong.push(`${k} is in PAGE_GATED_KEYS but has no PAGE_PERMISSION entry`);
    expect(wrong).toEqual([]);
  });
  it("the breach register really is owner-only in its source", () => {
    expect(routeSource("/settings/privacy/breaches")).toMatch(/role !== "owner"/);
  });
});

// ---------------------------------------------------------------------------------------------------- nav vs routes
const navHrefs = (role: (typeof ROLES)[number]) => ({
  sidebar: navFor(role).flatMap((g) => g.items.map((i) => i.href)),
  settings: settingsLinksFor(role).map((l) => l.href),
  mobile: mobileNavFor(role).map((i) => i.href),
});
describe("the nav only links to routes the role can open", () => {
  for (const role of ROLES) {
    it(`${role}: sidebar, settings list and mobile bar`, () => {
      const bad: string[] = [];
      for (const [where, hrefs] of Object.entries(navHrefs(role))) {
        for (const h of hrefs) {
          if (isObjectLink(h)) continue;
          if (!isAppRoute(h)) { bad.push(`${where}: ${h} is not a route`); continue; }
          const c = cell(h, role);
          if (!opens(c)) bad.push(`${where}: ${h} is ${c.s}${c.s === "redirected" ? " " + c.to : ""} for ${role}`);
        }
      }
      expect(bad).toEqual([]);
    });
  }
  it("every static nav entry (any role) is a real route", () => {
    for (const i of [...NAV.flatMap((g) => g.items), ...SETTINGS_NAV]) expect(isAppRoute(i.href), i.href).toBe(true);
  });
});

describe("orphans: routes a role can open that no nav links", () => {
  const linked = new Set<string>();
  for (const role of ROLES) { const n = navHrefs(role); for (const h of [...n.sidebar, ...n.settings, ...n.mobile]) linked.add(h); }
  const orphans = () => rows
    .filter((r) => r.area === "app" && !r.handler && !r.route.includes("[") && ROLES.some((role) => opens(r.cells[role])) && !linked.has(r.route))
    .map((r) => r.route);
  it("matches the allowlist exactly (a new orphan fails; a stale allowlist entry fails)", () => {
    expect(orphans().sort()).toEqual(Object.keys(ORPHAN_ALLOWLIST).sort());
  });
  it("detail pages ([id] routes) and download handlers are excluded from the orphan rule: they are reached from their list page", () => {
    expect(rows.filter((r) => r.area === "app" && (r.route.includes("[") || r.handler)).length).toBeGreaterThan(0);
  });
});

// ---------------------------------------------------------------------------------------------------- 404 vs 403, signed out
describe("unknown URLs", () => {
  const UNKNOWN = ["/nope", "/settings/nope", "/settings/privacy/breaches/x", "/sales/nope", "/leads/1/edit", "/data-health/x", "/import/nope", "/o/a/b/c", "/contacts/x", "/analytics/social/x", "/admin/nope"];
  for (const role of ROLES) {
    it(`${role}: unknown URLs fall through to the framework 404, never a role 403`, async () => {
      for (const u of UNKNOWN) {
        if (!u.startsWith("/admin/")) expect(isKnownPath(u), u).toBe(false);
        const p = await probe(role, u);
        expect(p, `${role} ${u}`).toEqual({ kind: "next" });
      }
    });
  }
  it("a platform admin also gets the 404 for an unknown console URL", async () => {
    expect(await probe("platform_admin", "/admin/nope")).toEqual({ kind: "next" });
  });
  it("a real route a role may not open is still a 403 (the rule is not 'everything is a 404')", async () => {
    expect(await probe("viewer", "/settings")).toEqual({ kind: "forbidden" });
    expect(await probe("sales_rep", "/admin")).toEqual({ kind: "forbidden" });
  });
  it("signed out: every workspace and console route redirects to its login page", async () => {
    for (const r of rows.filter((x) => x.area !== "open" && x.route !== "/admin/login")) {
      const p = await probe(null, sampleUrl(r.route));
      expect(p.kind, r.route).toBe("redirect");
      expect((p as { to: string }).to.startsWith(r.area === "admin" ? "/admin/login" : "/login"), r.route).toBe(true);
    }
  });
});

// ---------------------------------------------------------------------------------------------------- generated artefacts
const LABEL: Record<Cell["s"], string> = { allowed: "allowed", own: "allowed (own)", "read-only": "read-only", masked: "read-only (masked)", open: "open", self: "per object", "in-page-denied": "denied in page", forbidden: "forbidden 403", redirected: "redirected", "not-found": "404" };
const SHORT: Record<Cell["s"], string> = { allowed: "allowed", own: "own", "read-only": "read-only", masked: "masked", open: "open", self: "self", "in-page-denied": "denied*", forbidden: "403", redirected: "->", "not-found": "404" };
const cellText = (c: Cell) => (c.s === "redirected" ? `-> ${c.to}` : SHORT[c.s]);

function renderDoc(): string {
  const heads = ACTORS.map((a) => ACTOR_LABEL[a]);
  const table = (rs: Row[], withGuard: boolean) => [
    `| Route | ${withGuard ? "Guard | " : ""}${heads.join(" | ")} |`,
    `|---|${withGuard ? "---|" : ""}${heads.map(() => "---").join("|")}|`,
    ...rs.map((r) => `| \`${r.route}\`${r.handler ? " (download)" : ""} | ${withGuard ? `${r.guard ?? "NONE"}${r.inPage ? `; page asserts \`${r.inPage}\`` : ""} | ` : ""}${ACTORS.map((a) => cellText(r.cells[a])).join(" | ")} |`),
  ].join("\n");
  const count = (rs: Row[]) => {
    const t: Partial<Record<Cell["s"], number>> = {};
    for (const r of rs) for (const a of ACTORS) t[r.cells[a].s] = (t[r.cells[a].s] ?? 0) + 1;
    return Object.entries(t).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${LABEL[k as Cell["s"]]} ${n}`).join(", ");
  };
  const navLines = ROLES.map((role) => {
    const n = navHrefs(role);
    return `- **${ACTOR_LABEL[role]}**: sidebar ${n.sidebar.map((h) => `\`${h}\``).join(" ")}; settings list ${n.settings.length ? n.settings.map((h) => `\`${h}\``).join(" ") : "none"}; mobile bar ${n.mobile.map((h) => `\`${h}\``).join(" ")}`;
  });
  const app = rows.filter((r) => r.area === "app"), adm = rows.filter((r) => r.area === "admin"), opn = rows.filter((r) => r.area === "open");
  return lf(`# UI authorisation matrix

Generated by \`node scripts/gen-ui-authz-matrix.mjs\` (AUD-154). Do not edit by hand: \`--check\` fails when this file is stale.
Source of truth: the permission catalogue (\`src/lib/authz/catalog\`), the page matrix derived from it (\`PAGE_ACCESS\`, pinned to the SQL seed by
\`sql-parity.test.ts\`), the page permission map (\`src/lib/authz/pages.ts\`) and the route tree.

## How a cell is derived

1. **Route guard (real).** \`src/middleware.ts\` is called for a GET of the route with a signed demo session of that role (and a platform admin session
   with no support session). The answer is read from the response: 403 rewrite, redirect, or pass-through. Nothing is looked up in a second table.
2. **Page matrix letter.** When the middleware lets the request through, \`accessFor\` gives the letter: F allowed, E own records, R read-only, M masked.
3. **In-page gate.** Some pages then show a denied state with HTTP 200 (\`denied*\`). The permission each page asserts is \`PAGE_PERMISSION\` restricted to
   \`PAGE_GATED_KEYS\`; \`ui-matrix.test.ts\` proves both directions against the page source (a regex over the route's own files and the files they import,
   two hops deep, so it is static analysis, not a proof).
4. **Unknown URLs** are not in the table: signed-in users get the framework 404 whatever their role (route manifest \`src/lib/auth/route-manifest.ts\`,
   generated from the file tree). Signed-out visitors are redirected to \`/login\` (or \`/admin/login\`).

Legend: \`allowed\` full access · \`own\` own or assigned records · \`read-only\` · \`masked\` read-only with personal data masked · \`open\` every signed-in actor
or public · \`self\` the route authorises itself per object or per action · \`denied*\` middleware lets it through, the page shows its denied state (HTTP 200)
· \`403\` forbidden page · \`-> /x\` redirected. Platform admins have no workspace unless a support session is open, so they are sent to \`/admin\`.
Module switches (tenant config) can additionally turn a route into a 403; the matrix is for a tenant with every module on.

## Totals

- Workspace routes (${app.length} routes x ${ACTORS.length} actors = ${app.length * ACTORS.length} cells): ${count(app)}
- Platform console (${adm.length} routes): ${count(adm)}
- Public and sign-in flow (${opn.length} routes): ${count(opn)}

## Workspace routes

${table(app, true)}

## Platform console (\`/admin\`)

${table(adm, false)}

## Public and sign-in routes

${table(opn, false)}

## What each role's navigation links

Every link below opens for that role (test: "the nav only links to routes the role can open").

${navLines.join("\n")}

## Orphans (reachable, not in any nav; allowlisted with a reason)

${Object.entries(ORPHAN_ALLOWLIST).map(([r, why]) => `- \`${r}\`: ${why}`).join("\n")}

Detail pages (\`[id]\`, \`[key]\`) and download handlers are reached from their list page and are not orphans.
`);
}

/** Cypress fixture: static workspace pages only (dynamic pages 404 on a sample id). Status the document request must return per persona role. */
function renderFixture() {
  const out: Record<string, Record<string, { status: number; location?: string }>> = {};
  for (const r of rows.filter((x) => x.area === "app" && !x.handler && !x.route.includes("["))) {
    out[r.route] = {};
    for (const role of ROLES) {
      const c = r.cells[role];
      out[r.route][role] = c.s === "forbidden" ? { status: 403 } : c.s === "redirected" ? { status: 307, location: c.to } : { status: 200 };
    }
  }
  return JSON.stringify({ generatedBy: "scripts/gen-ui-authz-matrix.mjs", note: "document request, redirects not followed; 200 includes pages that show their own denied state", routes: out }, null, 1) + "\n";
}

describe("generated files", () => {
  for (const [name, file, make] of [["docs/AUTHZ-MATRIX.md", DOC, renderDoc], ["cypress/fixtures/authz-ui-matrix.json", FIXTURE, renderFixture]] as const) {
    it(`${name} is current`, () => {
      const next = make();
      if (UPDATE) { writeFileSync(file, next); return; }
      let prev = "";
      try { prev = lf(readFileSync(file, "utf8")); } catch { /* missing */ }
      expect(prev, `${name} is stale: run node scripts/gen-ui-authz-matrix.mjs`).toBe(next);
    });
  }
});
