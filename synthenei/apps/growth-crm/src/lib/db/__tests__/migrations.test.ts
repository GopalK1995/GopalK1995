// AUD-062: migrations are reproducible. File names are Supabase-CLI compatible (<14-digit version>_<name>.sql), the (version,name)
// pairs equal the live schema_migrations history (supabase/live-migration-history.json), order is unambiguous, rollbacks point at
// real migrations, and supabase/schema.sql is the generated concatenation. Update the JSON snapshot when the owner applies a pending file.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import history from "../../../../supabase/live-migration-history.json";

const root = process.cwd();
const dir = join(root, "supabase/migrations");
const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();

describe("supabase/migrations naming and live history", () => {
  it("every file is <14-digit version>_<NNNN[x]_name>.sql with a unique version", () => {
    const bad = files.filter((f) => !/^\d{14}_\d{4}[a-z]?_[a-z0-9_]+\.sql$/.test(f));
    expect(bad).toEqual([]);
    const versions = files.map((f) => f.slice(0, 14));
    expect(new Set(versions).size).toBe(versions.length);
  });
  it("every live-applied migration has the file <version>_<name>.sql (CLI sees local == remote, no repair)", () => {
    const missing = history.applied.filter((m) => !files.includes(`${m.version}_${m.name}.sql`)).map((m) => `${m.version}_${m.name}`);
    expect(missing).toEqual([]);
  });
  it("files that are not in the live history are exactly the listed pending ones plus newer migrations", () => {
    const known = new Set([...history.applied, ...history.pending].map((m) => `${m.version}_${m.name}.sql`));
    const lastApplied = history.applied.map((m) => m.version).sort().at(-1)!;
    const extra = files.filter((f) => !known.has(f));
    for (const f of extra) expect(f.slice(0, 14) > lastApplied, `${f} must sort after the last live migration ${lastApplied}`).toBe(true);
    for (const p of history.pending) expect(files.includes(`${p.version}_${p.name}.sql`), `pending ${p.name} has no file`).toBe(true);
  });
  it("every rollback script belongs to an existing migration number", () => {
    const rb = readdirSync(join(root, "supabase/rollback")).filter((f) => f.endsWith(".sql"));
    const nums = new Set(files.map((f) => f.slice(15, 19)));
    expect(rb.filter((f) => !/^\d{4}_down\.sql$/.test(f) || !nums.has(f.slice(0, 4)))).toEqual([]);
  });
  it("supabase/schema.sql is the generated concatenation of the migrations", () => {
    expect(existsSync(join(root, "scripts/gen-schema-sql.mjs"))).toBe(true);
    expect(() => execFileSync(process.execPath, ["scripts/gen-schema-sql.mjs", "--check"], { cwd: root, stdio: "pipe" })).not.toThrow();
  });
});
