// Static look at a route's source (AUD-154): which permission does the page or handler itself assert? Used by the matrix test to prove that
// PAGE_PERMISSION / PAGE_GATED_KEYS describe what the code really does, in both directions. Heuristic by design (regex over the route's own
// files and the files they import, two hops deep) and documented as such in docs/AUTHZ-MATRIX.md.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const SRC = resolve(__dirname, "../../..");              // src/
const APP = join(SRC, "app");
const lf = (t: string) => t.split("\r").join("");

function filesIn(dir: string, acc: string[] = []): string[] {
  if (!existsSync(dir)) return acc;
  for (const n of readdirSync(dir)) {
    if (n === "__tests__" || n === "node_modules") continue;
    const p = join(dir, n);
    if (statSync(p).isDirectory()) filesIn(p, acc); else if (/\.(ts|tsx)$/.test(n) && !/\.test\./.test(n)) acc.push(p);
  }
  return acc;
}
const resolveImport = (from: string, spec: string): string | null => {
  const base = spec.startsWith("@/") ? join(SRC, spec.slice(2)) : spec.startsWith(".") ? resolve(dirname(from), spec) : null;
  if (!base) return null;
  for (const c of [base + ".ts", base + ".tsx", join(base, "index.ts"), join(base, "index.tsx")]) if (existsSync(c)) return c;
  return null;
};
const importsOf = (file: string) => [...lf(readFileSync(file, "utf8")).matchAll(/from\s+["']([^"']+)["']/g)].map((m) => resolveImport(file, m[1])).filter((x): x is string => !!x);

/** URL pattern (/settings/billing/invoice/[id]) -> the file that serves it. */
export function routeFile(route: string): string {
  const segs = route.split("/").filter(Boolean);
  const walk = (dir: string, rest: string[]): string | null => {
    if (!rest.length) for (const n of ["page.tsx", "route.ts"]) if (existsSync(join(dir, n))) return join(dir, n);
    const entries = existsSync(dir) ? readdirSync(dir).filter((n) => statSync(join(dir, n)).isDirectory()) : [];
    // route groups (x) are transparent
    for (const g of entries.filter((n) => /^\(.*\)$/.test(n))) { const r = walk(join(dir, g), rest); if (r) return r; }
    if (rest.length) { const next = entries.includes(rest[0]) ? join(dir, rest[0]) : null; return next ? walk(next, rest.slice(1)) : null; }
    return null;
  };
  const f = walk(APP, segs);
  if (!f) throw new Error(`no file serves ${route}`);
  return f;
}

/** Source text a route's gate could live in: its own directory (page, loaders, components), the sibling _lib dirs above it, and two hops of imports. */
export function routeSource(route: string): string {
  const entry = routeFile(route);
  const seen = new Set<string>(), queue: [string, number][] = [[entry, 0]];
  for (let d = dirname(entry); d.startsWith(APP) && d !== APP; d = dirname(d)) { for (const f of filesIn(join(d, "_lib"))) queue.push([f, 1]); }
  // The route's own directory: the files beside it and its private _lib / _components folders, never a child route's folder.
  for (const n of readdirSync(dirname(entry))) {
    const p = join(dirname(entry), n);
    if (statSync(p).isDirectory()) { if (n.startsWith("_")) for (const f of filesIn(p)) queue.push([f, 1]); }
    else if (/\.(ts|tsx)$/.test(n) && !/\.test\./.test(n)) queue.push([p, 1]);
  }
  const out: string[] = [];
  while (queue.length) {
    const [f, depth] = queue.shift()!;
    if (seen.has(f)) continue;
    seen.add(f); out.push(lf(readFileSync(f, "utf8")));
    if (depth < 2) for (const i of importsOf(f)) queue.push([i, depth + 1]);
  }
  return out.join("\n");
}

/** True when the source calls a permission check with this literal key (can / decide / assertCan / canDo / engineCan, any argument before it). */
export function assertsPerm(source: string, perm: string): boolean {
  const k = perm.split(".").join("\\.");
  return new RegExp(`\\b(?:can|decide|assertCan|canDo|engineCan|requirePerm)\\([^)]*["'\`]${k}["'\`]`).test(source);
}
