// Indian financial year (AUD-143): 1 April to 31 March, named for the year it starts in and printed as "FY 2026-27".
// Pure and client-safe. Dates are read as IST calendar days (see datetime.ts), so 31 Mar 23:30 IST is still the old year even when the UTC date
// has already rolled over. Reports group by `fyKey` (the starting year) and show `fyLabel`.
import { istParts } from "./datetime";

type Instant = string | number | Date;
export const FY_START_MONTH = 4; // April, 1-based

/** Starting calendar year of the financial year that contains the instant (IST), or null for an invalid date. */
export function fyKey(v: Instant): number | null {
  const p = istParts(v);
  if (!p) return null;
  return p.mo >= FY_START_MONTH ? p.y : p.y - 1;
}
/** "FY 2026-27" for a starting year. The century is dropped from the second half only (FY 2099-00 stays correct). */
export const fyLabelOf = (startYear: number): string => `FY ${startYear}-${String((startYear + 1) % 100).padStart(2, "0")}`;
export function fyLabel(v: Instant): string { const k = fyKey(v); return k === null ? "" : fyLabelOf(k); }
/** Quarter within the financial year: Apr-Jun = Q1, Jul-Sep = Q2, Oct-Dec = Q3, Jan-Mar = Q4. */
export function fyQuarter(v: Instant): 1 | 2 | 3 | 4 | null {
  const p = istParts(v);
  if (!p) return null;
  return (Math.floor(((p.mo - FY_START_MONTH + 12) % 12) / 3) + 1) as 1 | 2 | 3 | 4;
}
/** Inclusive IST day range of a financial year, as "YYYY-MM-DD" strings (matches istDayKey). */
export const fyRange = (startYear: number): { from: string; to: string } => ({ from: `${startYear}-04-01`, to: `${startYear + 1}-03-31` });
/** Group rows by the financial year of a date field, ascending. Rows with an invalid date are skipped. */
export function groupByFy<T>(rows: readonly T[], dateOf: (row: T) => Instant | null | undefined): { key: number; label: string; rows: T[] }[] {
  const by = new Map<number, T[]>();
  for (const r of rows) {
    const d = dateOf(r);
    const k = d == null ? null : fyKey(d);
    if (k !== null) (by.get(k) ?? by.set(k, []).get(k)!).push(r);
  }
  return [...by.entries()].sort((a, b) => a[0] - b[0]).map(([key, rs]) => ({ key, label: fyLabelOf(key), rows: rs }));
}
