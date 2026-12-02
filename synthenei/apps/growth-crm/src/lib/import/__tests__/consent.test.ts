// @vitest-environment node
// AUD-099: consent flags in a file create no consent without an attestation; with one, every grant has a consent_log row via "import".
import { describe, expect, it } from "vitest";
import type { Db } from "@/lib/db/client";
import { attestationSchema, todayIst, type ConsentAttestation } from "../attestation";
import { writePlan, type WriteOptions } from "../engine";
import type { PlannedRow } from "../types";

type R = Record<string, unknown>;
type Res = { data: unknown; error: { code?: string } | null };

class FakeDb {
  tables: Record<string, R[]> = { leads: [], consent_log: [], notice_versions: [] };
  failLog = false;
  n = 0;
  from(t: string) { return new Q(this, t); }
  lead(r: R): R { const row = { id: `id-${++this.n}`, workspace_id: "ws", deleted_at: null, custom: {}, updated_at: "u0", consent_marketing: false, consent_whatsapp: false, ...r }; this.tables.leads.push(row); return row; }
}
class Q implements PromiseLike<Res> {
  private op: "select" | "insert" | "update" = "select";
  private body: R | R[] = [];
  private filters: ((r: R) => boolean)[] = [];
  private one = false;
  constructor(private db: FakeDb, private t: string) {}
  select() { return this; }
  insert(v: R | R[]) { this.op = "insert"; this.body = v; return this; }
  update(v: R) { this.op = "update"; this.body = v; return this; }
  eq(c: string, v: unknown) { this.filters.push((r) => r[c] === v); return this; }
  in(c: string, v: unknown[]) { this.filters.push((r) => v.includes(r[c])); return this; }
  is(c: string, v: unknown) { this.filters.push((r) => (r[c] ?? null) === v); return this; }
  ilike(c: string, v: string) { this.filters.push((r) => String(r[c]).toLowerCase() === v.toLowerCase()); return this; }
  order() { return this; }
  limit() { return this; }
  maybeSingle() { this.one = true; return this; }
  private exec(): Res {
    const rows = this.db.tables[this.t];
    if (this.op === "insert") {
      if (this.t === "consent_log" && this.db.failLog) return { data: null, error: { code: "XX000" } };
      for (const b of Array.isArray(this.body) ? this.body : [this.body]) {
        rows.push({ id: `id-${++this.db.n}`, deleted_at: null, custom: {}, updated_at: "u0", occurred_at: new Date().toISOString(), ...(this.t === "leads" ? { consent_marketing: false, consent_whatsapp: false } : {}), ...b });
      }
      return { data: null, error: null };
    }
    const hit = rows.filter((r) => this.filters.every((f) => f(r)));
    if (this.op === "update") { for (const r of hit) Object.assign(r, this.body); return { data: hit.map((r) => ({ id: r.id })), error: null }; }
    const copy = hit.map((r) => ({ ...r }));
    return { data: this.one ? (copy[0] ?? null) : copy, error: null };
  }
  then<A, B>(ok?: ((v: Res) => A | PromiseLike<A>) | null, bad?: ((e: unknown) => B | PromiseLike<B>) | null) { return Promise.resolve().then(() => this.exec()).then(ok, bad); }
}

const attestation: ConsentAttestation = { source: "Trade fair sign-up sheet", date: "2026-01-10", wording: "I agree to receive offers by email and WhatsApp.", confirmed: true };
const row = (record: R, extra: Partial<PlannedRow> = {}): PlannedRow => ({ rowNo: 2, status: "new", record, custom: {}, issues: [], dupId: null, dupKey: null, ...extra });
const opts = (db: FakeDb, extra: Partial<WriteOptions> = {}): WriteOptions => ({ db: db as unknown as Db, ws: "ws", tenantId: "t", object: "lead", mode: "merge", source: "csv", ...extra });
const consent = { jobId: "11111111-1111-4111-8111-111111111111", recordedBy: "user-1", attestation };
const flagged = { full_name: "A", email: "a@example.com", consent_marketing: true, consent_whatsapp: true };

describe("import consent", () => {
  it("without an attestation, flags in the file create no consent", async () => {
    const db = new FakeDb();
    const res = await writePlan([row(flagged)], opts(db));
    expect(res.created).toBe(1);
    expect(db.tables.leads[0]).toMatchObject({ consent_marketing: false, consent_whatsapp: false });
    expect(db.tables.consent_log).toHaveLength(0);
  });

  it("without an attestation, merging a yes leaves the existing record unflagged", async () => {
    const db = new FakeDb();
    const l = db.lead({ email: "a@example.com", full_name: "A" });
    await writePlan([row(flagged, { status: "duplicate", dupId: String(l.id) })], opts(db));
    expect(l).toMatchObject({ consent_marketing: false, consent_whatsapp: false });
    expect(db.tables.consent_log).toHaveLength(0);
  });

  it("with an attestation, writes one consent_log row per grant and then sets the flags", async () => {
    const db = new FakeDb();
    const res = await writePlan([row(flagged), row({ full_name: "B", email: "b@example.com" }, { rowNo: 3 })], opts(db, { consent }));
    expect(res.consent).toEqual({ granted: 2, withdrawn: 0, issues: [] });
    expect(db.tables.consent_log).toHaveLength(2);
    expect(db.tables.consent_log[0]).toMatchObject({ lead_id: db.tables.leads[0].id, action: "granted", captured_via: "import", recorded_by: "user-1", form_id: `crm:import:${consent.jobId}` });
    expect(String(db.tables.consent_log[0].note)).toContain("Trade fair sign-up sheet");
    expect(String(db.tables.consent_log[0].notice_version)).toMatch(/^import:[a-f0-9]{16}$/);
    expect(db.tables.notice_versions[0].text_snapshot).toContain(attestation.wording);
    expect(db.tables.leads[0]).toMatchObject({ consent_marketing: true, consent_whatsapp: true });
    expect(db.tables.leads[1]).toMatchObject({ consent_marketing: false });
  });

  it("does not re-grant over a withdrawal made on or after the attested date", async () => {
    const db = new FakeDb();
    const l = db.lead({ email: "a@example.com", full_name: "A" });
    const first = await writePlan([row({ email: "a@example.com", consent_marketing: true }, { status: "duplicate", dupId: String(l.id) })], opts(db, { consent }));
    expect(first.consent?.granted).toBe(1);
    const ref = db.tables.consent_log[0].subject_ref;
    db.tables.consent_log.push({ id: "w", workspace_id: "ws", lead_id: l.id, subject_ref: ref, purpose: "marketing_email", action: "withdrawn", occurred_at: "2026-02-01T00:00:00Z" });
    l.consent_marketing = false;
    const again = await writePlan([row({ email: "a@example.com", consent_marketing: true }, { status: "duplicate", dupId: String(l.id) })], opts(db, { consent }));
    expect(again.consent?.issues).toEqual([{ rowNo: 2, reason: "consent_withdrawn_since" }]);
    expect(l.consent_marketing).toBe(false);
  });

  it("records an explicit no on a consented record as a withdrawal, even without an attestation", async () => {
    const db = new FakeDb();
    const l = db.lead({ email: "a@example.com", full_name: "A", consent_marketing: true });
    await writePlan([row({ consent_marketing: false, consent_whatsapp: false }, { status: "duplicate", dupId: String(l.id) })], opts(db));
    expect(db.tables.consent_log).toHaveLength(1);
    expect(db.tables.consent_log[0]).toMatchObject({ purpose: "marketing_email", action: "withdrawn", captured_via: "import", recorded_by: null });
    expect(l.consent_marketing).toBe(false);
  });

  it("leaves the flag off when the log row cannot be written", async () => {
    const db = new FakeDb();
    db.failLog = true;
    const res = await writePlan([row({ full_name: "A", email: "a@example.com", consent_marketing: true })], opts(db, { consent }));
    expect(res.consent?.issues).toEqual([{ rowNo: 2, reason: "consent_not_recorded" }]);
    expect(db.tables.leads[0].consent_marketing).toBe(false);
  });

  it("rejects incomplete or future-dated attestations", () => {
    expect(attestationSchema.safeParse(attestation).success).toBe(true);
    for (const bad of [{ confirmed: false }, { source: " " }, { wording: "yes" }, { date: "2026-02-30" }, { date: "2999-01-01" }, { date: "" }]) {
      expect(attestationSchema.safeParse({ ...attestation, ...bad }).success).toBe(false);
    }
    expect(attestationSchema.safeParse({ ...attestation, date: todayIst() }).success).toBe(true);
  });
});
