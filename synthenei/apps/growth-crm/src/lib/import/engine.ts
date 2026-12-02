// Import engine: loads the workspace's existing duplicate keys and writes a plan. Takes the Db so the job (service role) and tests share it.
// Writes are batched; a failing batch is retried row by row so one bad row never loses its neighbours. Merges are version-guarded
// (updated_at) so a concurrent edit is never overwritten, and a row created concurrently (unique violation) is merged or skipped, never misreported.
import type { Db } from "@/lib/db/client";
import { from } from "@/lib/db/query";
import { splitConsent } from "./attestation";
import { applyImportConsent, type ConsentItem, type ConsentOutcome, type ImportConsent } from "./consent";
import { indexRow } from "./dedupe";
import { WRITE_BATCH } from "./limits";
import { TABLE_OF } from "./targets";
import { emptyIndex, type DupMode, type ExistingIndex, type ImportObject, type PlannedRow } from "./types";

type Row = Record<string, unknown>;
const PAGE = 1000;

/** Every live record's duplicate keys in the workspace (keyset by id; never loads whole rows). */
export async function loadExistingIndex(db: Db, ws: string, object: ImportObject): Promise<ExistingIndex> {
  const idx = emptyIndex();
  const cols = object === "account" ? "id,name,city" : "id,email,phone";
  let last: string | null = null;
  for (;;) {
    let q = from(db, TABLE_OF[object]).select(cols).eq("workspace_id", ws).is("deleted_at", null).order("id", { ascending: true }).limit(PAGE);
    if (last) q = q.gt("id", last);
    const { data, error } = await q;
    if (error) throw new Error("existing keys could not be read");
    const rows = (data as Row[] | null) ?? [];
    for (const r of rows) indexRow(object, { id: String(r.id), email: r.email as string | null, phone: r.phone as string | null, name: r.name as string | null, city: r.city as string | null }, idx);
    if (rows.length < PAGE) return idx;
    last = String(rows[rows.length - 1].id);
  }
}

export type WriteFailReason = "write_failed" | "merge_conflict";
export interface WriteResult {
  created: number; merged: number; skipped: number; failed: { rowNo: number; reason: WriteFailReason }[];
  /** Present only when consent values in the file led to a log row or a problem. */
  consent?: ConsentOutcome;
}
export interface WriteOptions { db: Db; ws: string; tenantId: string; object: ImportObject; mode: DupMode; source: string; /** Without it a "yes" in a consent column is ignored. */ consent?: ImportConsent; onProgress?: (done: number) => Promise<void> | void; shouldStop?: () => boolean }

/** How often a merge re-reads and retries when the record changed underneath it. */
export const MERGE_ATTEMPTS = 3;
const UNIQUE_VIOLATION = "23505";

/** The columns a row may write. Consent columns are never written as plain values (AUD-099): see ./consent. */
const columnsOf = (p: PlannedRow, o: WriteOptions): Row => (o.object === "lead" ? splitConsent(p.record).record : p.record);

/** With an attestation, new leads get their id here so their consent rows can name them. Every row gets one: bulk inserts need the same keys. */
const withId = (p: PlannedRow, o: WriteOptions): PlannedRow => (o.object === "lead" && o.consent ? { ...p, record: { ...p.record, id: crypto.randomUUID() } } : p);

const insertBody = (p: PlannedRow, o: WriteOptions): Row => ({
  ...columnsOf(p, o),
  ...(o.object === "lead" && p.record.source === undefined ? { source: o.source } : {}),
  ...(Object.keys(p.custom).length ? { custom: p.custom } : {}),
  workspace_id: o.ws, tenant_id: o.tenantId,
});

const sameValue = (a: unknown, b: unknown): boolean => a === b || JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

type MergeOutcome = "merged" | "unchanged" | "conflict" | "gone" | "error";

/**
 * Merges one planned row into an existing record. Reads the current row, computes only the columns that actually change, and updates
 * with `updated_at = <value read>` as a guard (the trigger bumps updated_at on every write). Zero rows updated means someone edited it in
 * between: re-read and recompute (so their change is kept and ours is layered on top), up to MERGE_ATTEMPTS times. Re-running the same
 * file finds nothing to change and writes nothing.
 */
export async function mergeInto(o: WriteOptions, id: string, p: PlannedRow): Promise<MergeOutcome> {
  const table = TABLE_OF[o.object];
  const record = columnsOf(p, o);
  const keys = Object.keys(record);
  const hasCustom = Object.keys(p.custom).length > 0;
  const cols = ["updated_at", ...(hasCustom ? ["custom"] : []), ...keys].join(",");
  for (let attempt = 0; attempt < MERGE_ATTEMPTS; attempt++) {
    const cur = await from(o.db, table).select(cols).eq("workspace_id", o.ws).eq("id", id).is("deleted_at", null).maybeSingle();
    if (cur.error) return "error";
    const row = cur.data as Row | null;
    if (!row) return "gone";
    const patch: Row = {};
    for (const k of keys) if (!sameValue(row[k], record[k])) patch[k] = record[k];
    if (hasCustom) {
      const merged = { ...((row.custom as Row | null | undefined) ?? {}), ...p.custom };
      if (!sameValue(row.custom ?? {}, merged)) patch.custom = merged;
    }
    if (!Object.keys(patch).length) return "unchanged";
    let q = from(o.db, table).update(patch).eq("workspace_id", o.ws).eq("id", id);
    q = row.updated_at == null ? q.is("updated_at", null) : q.eq("updated_at", row.updated_at);
    const { data, error } = await q.select("id");
    if (error) return "error";
    if (Array.isArray(data) && data.length > 0) return "merged";
    // zero rows: the version moved (or the row was deleted); the next pass re-reads to tell which
  }
  return "conflict";
}

const escapeLike = (s: string): string => s.replace(/[\\%_]/g, "\\$&");

/** Finds the live record a unique-index collision refers to (same keys the planner uses). */
async function findExisting(o: WriteOptions, p: PlannedRow): Promise<string | null> {
  const table = TABLE_OF[o.object];
  const probe = async (col: string, v: string, ci: boolean): Promise<string | null> => {
    const base = from(o.db, table).select("id").eq("workspace_id", o.ws).is("deleted_at", null);
    const { data } = await (ci ? base.ilike(col, escapeLike(v)) : base.eq(col, v)).limit(1);
    const hit = (data as Row[] | null)?.[0];
    return hit ? String(hit.id) : null;
  };
  if (o.object === "account") return typeof p.record.name === "string" ? probe("name", p.record.name, true) : null;
  if (typeof p.record.email === "string") { const id = await probe("email", p.record.email, true); if (id) return id; }
  if (typeof p.record.phone === "string") return probe("phone", p.record.phone, false);
  return null;
}

/** Queues what a written row says about consent. A new lead starts with none, so only its "yes" values matter. */
function noteConsent(o: WriteOptions, pending: ConsentItem[], p: PlannedRow, leadId: unknown, isNew: boolean): void {
  if (o.object !== "lead") return;
  const { yes, no } = splitConsent(p.record);
  const item = { rowNo: p.rowNo, leadId: String(leadId), yes: o.consent ? yes : [], no: isNew ? [] : no };
  if (item.yes.length || item.no.length) pending.push(item);
}

async function flushConsent(o: WriteOptions, pending: ConsentItem[], res: WriteResult): Promise<void> {
  if (!pending.length) return;
  const out = await applyImportConsent(o, pending.splice(0));
  if (!out.granted && !out.withdrawn && !out.issues.length) return;
  const sum = res.consent ?? { granted: 0, withdrawn: 0, issues: [] };
  res.consent = { granted: sum.granted + out.granted, withdrawn: sum.withdrawn + out.withdrawn, issues: [...sum.issues, ...out.issues] };
}

/** Inserts one row. A unique violation means the record was created after the plan was made: merge into it (merge mode) or skip it. */
async function insertOne(o: WriteOptions, p: PlannedRow, res: WriteResult, pending: ConsentItem[]): Promise<void> {
  const one = await from(o.db, TABLE_OF[o.object]).insert(insertBody(p, o));
  if (!one.error) { res.created++; noteConsent(o, pending, p, p.record.id, true); return; }
  if (one.error.code !== UNIQUE_VIOLATION) { res.failed.push({ rowNo: p.rowNo, reason: "write_failed" }); return; }
  const id = await findExisting(o, p);
  if (!id) { res.failed.push({ rowNo: p.rowNo, reason: "write_failed" }); return; }
  const { id: _planned, ...record } = p.record; // the id meant for the insert must not be merged onto the other record
  await applyDuplicate(o, { ...p, record }, id, res, pending, false);
}

async function applyDuplicate(o: WriteOptions, p: PlannedRow, id: string, res: WriteResult, pending: ConsentItem[], mayInsert = true): Promise<void> {
  if (o.mode === "skip") { res.skipped++; return; }
  const r = await mergeInto(o, id, p);
  if (r === "merged" || r === "unchanged") {
    if (r === "merged") res.merged++; else res.skipped++;
    noteConsent(o, pending, p, id, false);
  }
  else if (r === "conflict") res.failed.push({ rowNo: p.rowNo, reason: "merge_conflict" });
  else if (r === "gone" && mayInsert) await insertOne(o, withId(p, o), res, pending);
  else res.failed.push({ rowNo: p.rowNo, reason: "write_failed" });
}

/** Writes new rows, and (merge mode) updates the existing record of each duplicate. Invalid and in-file duplicates are never written. */
export async function writePlan(rows: PlannedRow[], o: WriteOptions): Promise<WriteResult> {
  const table = TABLE_OF[o.object];
  const res: WriteResult = { created: 0, merged: 0, skipped: 0, failed: [] };
  const pending: ConsentItem[] = [];
  const fresh = rows.filter((r) => r.status === "new");
  for (let i = 0; i < fresh.length; i += WRITE_BATCH) {
    if (o.shouldStop?.()) return res;
    const batch = fresh.slice(i, i + WRITE_BATCH).map((p) => withId(p, o));
    const { error } = await from(o.db, table).insert(batch.map((p) => insertBody(p, o)));
    if (!error) { res.created += batch.length; for (const p of batch) noteConsent(o, pending, p, p.record.id, true); }
    else for (const p of batch) await insertOne(o, p, res, pending);
    await flushConsent(o, pending, res); // straight after the rows: a resumed job must not find them without their evidence
    await o.onProgress?.(res.created + res.merged);
  }
  const dups = rows.filter((r) => r.status === "duplicate");
  for (const p of dups) {
    if (o.mode === "skip" || !p.dupId) { res.skipped++; continue; }
    if (o.shouldStop?.()) break;
    await applyDuplicate(o, p, p.dupId, res, pending);
    if (pending.length >= WRITE_BATCH) await flushConsent(o, pending, res);
    if ((res.merged + res.skipped) % 25 === 0) await o.onProgress?.(res.created + res.merged);
  }
  await flushConsent(o, pending, res);
  await o.onProgress?.(res.created + res.merged);
  return res;
}
