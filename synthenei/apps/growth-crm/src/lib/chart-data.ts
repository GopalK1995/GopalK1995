// Pure helpers behind the role-specific visuals (AUD-198). No React, no clock: callers pass `nowMs`.
// Data-truth rule for every helper: a missing or non-finite input is skipped and counted, never turned into 0.

export type Bound = { key: string; label: string; min: number; max: number };

/** Count values into half-open [min, max) bounds. Values outside every bound, or not finite, are returned in `skipped`. */
export function bucketize(values: (number | null | undefined)[], bounds: Bound[]): { counts: number[]; skipped: number } {
  const counts = bounds.map(() => 0);
  let skipped = 0;
  for (const v of values) {
    if (typeof v !== "number" || !Number.isFinite(v)) { skipped++; continue; }
    const i = bounds.findIndex((b) => v >= b.min && v < b.max);
    if (i < 0) skipped++; else counts[i]++;
  }
  return { counts, skipped };
}

export const DAY_MS = 86_400_000;
/** Whole days late, at least 1 once the due time has passed; null when the date is missing or not yet due. */
export function daysOverdue(dueIso: string | null | undefined, nowMs: number): number | null {
  if (!dueIso) return null;
  const t = new Date(dueIso).getTime();
  if (!Number.isFinite(t) || t >= nowMs) return null;
  return Math.max(1, Math.ceil((nowMs - t) / DAY_MS));
}

/** Overdue-age buckets from the task spec: 1-3, 4-14, 15-30, 30+ days late. */
export const OVERDUE_BOUNDS: Bound[] = [
  { key: "d1_3", label: "1 to 3 days", min: 1, max: 4 }, { key: "d4_14", label: "4 to 14 days", min: 4, max: 15 },
  { key: "d15_30", label: "15 to 30 days", min: 15, max: 31 }, { key: "d30p", label: "More than 30 days", min: 31, max: Infinity },
];
/** Lead age in the queue: under 1, 1-3, 3-7, 7+ days. */
export const LEAD_AGE_BOUNDS: Bound[] = [
  { key: "d0_1", label: "Under 1 day", min: 0, max: 1 }, { key: "d1_3", label: "1 to 3 days", min: 1, max: 3 },
  { key: "d3_7", label: "3 to 7 days", min: 3, max: 7 }, { key: "d7p", label: "7 days or more", min: 7, max: Infinity },
];

/** Age in days (fractional); null when the date is missing, unparseable or in the future. */
export function ageDays(createdIso: string | null | undefined, nowMs: number): number | null {
  if (!createdIso) return null;
  const t = new Date(createdIso).getTime();
  if (!Number.isFinite(t) || t > nowMs) return null;
  return (nowMs - t) / DAY_MS;
}

/** Median of the finite numbers; null when there are none. */
export function median(values: (number | null | undefined)[]): number | null {
  const v = values.filter((x): x is number => typeof x === "number" && Number.isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

/** Row x column counts. Rows sort by total, largest first. */
export function crossCount(pairs: { row: string; col: string }[], colOrder: string[]): { rows: string[]; cols: string[]; cells: Record<string, Record<string, number>>; max: number; total: number } {
  const cells: Record<string, Record<string, number>> = {};
  for (const p of pairs) { const r = (cells[p.row] ??= {}); r[p.col] = (r[p.col] ?? 0) + 1; }
  const rowTotal = (r: string) => Object.values(cells[r]).reduce((a, b) => a + b, 0);
  const rows = Object.keys(cells).sort((a, b) => rowTotal(b) - rowTotal(a) || a.localeCompare(b));
  const max = rows.reduce((m, r) => Math.max(m, ...Object.values(cells[r])), 0);
  return { rows, cols: colOrder, cells, max, total: pairs.length };
}

export type Reply = { from: "lead" | "us" | "note"; at: string; status?: string };
const SENT = new Set(["sent", "delivered", "read"]);
/** Minutes from each inbound message to the next real outbound reply. Queued, simulated and failed sends and internal notes are not replies. */
export function responseMinutes(conversations: { messages: Reply[] }[]): number[] {
  const out: number[] = [];
  for (const c of conversations) {
    const ms = c.messages.filter((m) => m.from !== "note").sort((a, b) => a.at.localeCompare(b.at));
    let waiting: number | null = null;
    for (const m of ms) {
      const t = new Date(m.at).getTime();
      if (!Number.isFinite(t)) continue;
      if (m.from === "lead") { if (waiting === null) waiting = t; }
      else if (waiting !== null && (m.status === undefined || SENT.has(m.status))) { out.push(Math.max(0, (t - waiting) / 60_000)); waiting = null; }
    }
  }
  return out;
}
export const RESPONSE_BOUNDS: Bound[] = [
  { key: "m15", label: "Within 15 minutes", min: 0, max: 15 }, { key: "h1", label: "15 minutes to 1 hour", min: 15, max: 60 },
  { key: "h2", label: "1 to 2 hours", min: 60, max: 120 }, { key: "h24", label: "2 to 24 hours", min: 120, max: 1440 },
  { key: "d1", label: "More than 24 hours", min: 1440, max: Infinity },
];
