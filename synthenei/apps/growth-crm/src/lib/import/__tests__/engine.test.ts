// @vitest-environment node
// AUD-073: import merge is version-guarded and safe against concurrent creates and edits. Uses an in-memory fake of the PostgREST builder.
import { describe, expect, it } from "vitest";
import type { Db } from "@/lib/db/client";
import { MERGE_ATTEMPTS, writePlan, type WriteOptions } from "../engine";
import type { PlannedRow } from "../types";

type R = Record<string, unknown>;
const WS = "ws-1", T = "t-1";

/** In-memory leads table with updated_at bumped on every write, a unique index on lower(email), and hooks to interleave other writers. */
class FakeDb {
  rows: R[] = [];
  clock = 1;
  /** Runs once before the next N update statements (simulates a concurrent writer between read and write). */
  beforeUpdate: ((db: FakeDb) => void)[] = [];
  /** Runs before the next insert statement (simulates a concurrent create after the plan was made). */
  beforeInsert: ((db: FakeDb) => void)[] = [];
  updates = 0;
  tick(): string { return `2026-11-29T10:00:${String(this.clock++).padStart(2, "0")}.000000+00:00`; }
  seed(r: R): R { const row = { id: `id-${this.rows.length + 1}`, workspace_id: WS, deleted_at: null, custom: {}, updated_at: this.tick(), ...r }; this.rows.push(row); return row; }
  from(_t: string) { return new Q(this); }
}

class Q implements PromiseLike<{ data: unknown; error: { code?: string } | null }> {
  private op: "select" | "insert" | "update" = "select";
  private body: R | R[] | null = null;
  private filters: ((r: R) => boolean)[] = [];
  private cols: string | undefined;
  private wantRows = false;
  private single = false;
  private lim = Infinity;
  constructor(private db: FakeDb) {}
  select(cols?: string) { if (this.op === "update") this.wantRows = true; else this.cols = cols; return this; }
  insert(v: R | R[]) { this.op = "insert"; this.body = v; return this; }
  update(v: R) { this.op = "update"; this.body = v; return this; }
  eq(c: string, v: unknown) { this.filters.push((r) => r[c] === v); return this; }
  is(c: string, v: null | boolean) { this.filters.push((r) => (r[c] ?? null) === v); return this; }
  ilike(c: string, v: string) { this.filters.push((r) => typeof r[c] === "string" && (r[c] as string).toLowerCase() === v.toLowerCase()); return this; }
  limit(n: number) { this.lim = n; return this; }
  maybeSingle() { this.single = true; return this; }
  private exec(): { data: unknown; error: { code?: string } | null } {
    const db = this.db;
    if (this.op === "insert") {
      db.beforeInsert.shift()?.(db);
      const batch = Array.isArray(this.body) ? this.body : [this.body as R];
      const emails = new Set(db.rows.filter((x) => x.deleted_at == null && typeof x.email === "string").map((x) => (x.email as string).toLowerCase()));
      for (const b of batch) {
        const e = typeof b.email === "string" ? b.email.toLowerCase() : null;
        if (e && emails.has(e)) return { data: null, error: { code: "23505" } };
        if (e) emails.add(e);
      }
      for (const b of batch) db.rows.push({ id: `id-${db.rows.length + 1}`, deleted_at: null, custom: {}, updated_at: db.tick(), ...b });
      return { data: null, error: null };
    }
    if (this.op === "update") {
      db.beforeUpdate.shift()?.(db);
      db.updates++;
      const hit = db.rows.filter((r) => this.filters.every((f) => f(r)));
      for (const r of hit) { Object.assign(r, this.body); r.updated_at = db.tick(); }
      return { data: this.wantRows ? hit.map((r) => ({ id: r.id })) : null, error: null };
    }
    const hit = db.rows.filter((r) => this.filters.every((f) => f(r))).slice(0, this.lim).map((r) => ({ ...r }));
    return { data: this.single ? (hit[0] ?? null) : hit, error: null };
  }
  then<A, B>(ok?: ((v: { data: unknown; error: { code?: string } | null }) => A | PromiseLike<A>) | null, bad?: ((e: unknown) => B | PromiseLike<B>) | null) {
    return Promise.resolve().then(() => this.exec()).then(ok, bad);
  }
}

const opts = (db: FakeDb, mode: "merge" | "skip" = "merge"): WriteOptions => ({ db: db as unknown as Db, ws: WS, tenantId: T, object: "lead", mode, source: "csv" });
const dup = (rowNo: number, dupId: string, record: R, custom: R = {}): PlannedRow => ({ rowNo, status: "duplicate", record, custom, issues: [], dupId, dupKey: "email" });
const fresh = (rowNo: number, record: R, custom: R = {}): PlannedRow => ({ rowNo, status: "new", record, custom, issues: [], dupId: null, dupKey: null });

describe("import merge is version-guarded (AUD-073)", () => {
  it("merges only changed columns and keeps unrelated custom keys", async () => {
    const db = new FakeDb();
    const a = db.seed({ email: "a@x.example", full_name: "Old", city: "Pune", custom: { keep: 1 } });
    const res = await writePlan([dup(2, String(a.id), { email: "a@x.example", full_name: "New" }, { tier: "gold" })], opts(db));
    expect(res).toMatchObject({ merged: 1, created: 0, failed: [] });
    expect(db.rows[0]).toMatchObject({ full_name: "New", city: "Pune", custom: { keep: 1, tier: "gold" } });
  });

  it("a concurrent edit between read and write is not lost: re-reads and layers the import on top", async () => {
    const db = new FakeDb();
    const a = db.seed({ email: "a@x.example", full_name: "Old", phone: "+911" });
    db.beforeUpdate.push((d) => { d.rows[0].phone = "+912"; d.rows[0].updated_at = d.tick(); }); // someone edits the phone first
    const res = await writePlan([dup(2, String(a.id), { email: "a@x.example", full_name: "New" })], opts(db));
    expect(res.merged).toBe(1);
    expect(res.failed).toEqual([]);
    expect(db.rows[0]).toMatchObject({ full_name: "New", phone: "+912" });
    expect(db.updates).toBe(2);
  });

  it("an import column that someone else also changed concurrently: the import value is applied on the fresh version, and the other columns survive", async () => {
    const db = new FakeDb();
    const a = db.seed({ email: "a@x.example", full_name: "Old", city: "Pune" });
    db.beforeUpdate.push((d) => { d.rows[0].city = "Goa"; d.rows[0].updated_at = d.tick(); });
    await writePlan([dup(2, String(a.id), { email: "a@x.example", full_name: "New" })], opts(db));
    expect(db.rows[0]).toMatchObject({ full_name: "New", city: "Goa" });
  });

  it("gives up with a per-row merge_conflict after repeated concurrent edits, and never overwrites", async () => {
    const db = new FakeDb();
    const a = db.seed({ email: "a@x.example", full_name: "Old" });
    for (let i = 0; i < MERGE_ATTEMPTS; i++) db.beforeUpdate.push((d) => { d.rows[0].notes = `edit ${i}`; d.rows[0].updated_at = d.tick(); });
    const res = await writePlan([dup(7, String(a.id), { email: "a@x.example", full_name: "New" })], opts(db));
    expect(res.merged).toBe(0);
    expect(res.failed).toEqual([{ rowNo: 7, reason: "merge_conflict" }]);
    expect(db.rows[0].full_name).toBe("Old");
  });

  it("re-running the same file is idempotent: nothing is written the second time", async () => {
    const db = new FakeDb();
    const a = db.seed({ email: "a@x.example", full_name: "Old" });
    const plan = [dup(2, String(a.id), { email: "a@x.example", full_name: "New" }, { tier: "gold" })];
    await writePlan(plan, opts(db));
    const before = db.updates;
    const again = await writePlan(plan, opts(db));
    expect(again).toMatchObject({ merged: 0, skipped: 1, failed: [] });
    expect(db.updates).toBe(before);
  });

  it("a lead created concurrently after planning gives one row, merged, not write_failed", async () => {
    const db = new FakeDb();
    db.beforeInsert.push((d) => { d.seed({ email: "new@x.example", full_name: "Created elsewhere" }); });
    const res = await writePlan([fresh(2, { email: "New@x.example", full_name: "From file" })], opts(db));
    expect(db.rows.filter((r) => String(r.email).toLowerCase() === "new@x.example")).toHaveLength(1);
    expect(res.failed).toEqual([]);
    expect(res.merged).toBe(1);
    expect(db.rows[0].full_name).toBe("From file");
  });

  it("the same concurrent create in skip mode is skipped and the existing record is untouched", async () => {
    const db = new FakeDb();
    db.beforeInsert.push((d) => { d.seed({ email: "new@x.example", full_name: "Created elsewhere" }); });
    const res = await writePlan([fresh(2, { email: "new@x.example", full_name: "From file" })], opts(db, "skip"));
    expect(res).toMatchObject({ created: 0, merged: 0, skipped: 1, failed: [] });
    expect(db.rows).toHaveLength(1);
    expect(db.rows[0].full_name).toBe("Created elsewhere");
  });

  it("a batch with one concurrent duplicate still creates its neighbours", async () => {
    const db = new FakeDb();
    db.beforeInsert.push((d) => { d.seed({ email: "b@x.example", full_name: "B" }); });
    const res = await writePlan([fresh(2, { email: "a@x.example", full_name: "A" }), fresh(3, { email: "b@x.example", full_name: "B2" }), fresh(4, { email: "c@x.example", full_name: "C" })], opts(db));
    expect(res.created).toBe(2);
    expect(res.merged + res.skipped).toBe(1);
    expect(res.failed).toEqual([]);
    expect(db.rows.map((r) => r.email).sort()).toEqual(["a@x.example", "b@x.example", "c@x.example"]);
  });

  it("a record deleted since planning is created again instead of vanishing from the report", async () => {
    const db = new FakeDb();
    const a = db.seed({ email: "a@x.example", full_name: "Old", deleted_at: "2026-11-01T00:00:00Z" });
    const res = await writePlan([dup(2, String(a.id), { email: "a@x.example", full_name: "New" })], opts(db));
    expect(res.failed).toEqual([]);
    expect(res.created + res.merged).toBe(1);
  });

  it("skip mode never reads or writes existing records", async () => {
    const db = new FakeDb();
    const a = db.seed({ email: "a@x.example", full_name: "Old" });
    const res = await writePlan([dup(2, String(a.id), { email: "a@x.example", full_name: "New" })], opts(db, "skip"));
    expect(res.skipped).toBe(1);
    expect(db.updates).toBe(0);
  });
});
