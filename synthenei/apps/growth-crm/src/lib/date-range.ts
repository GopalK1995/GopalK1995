// ONE date-range definition for Home, Campaigns and Analytics (AUD-165). Presets only (7d, 30d, 90d, this month, financial year),
// all counted in IST calendar days INCLUDING today, so every widget on a page and every page agree on the same window.
// The window feeds the shared lead window (lead-window.ts: windowBounds / leadsInWindow with `days`), so nothing here re-derives day boundaries.
// "Prior period" is the same number of days immediately before the window.
import { fmtIstDate, istParts } from "./datetime";
import { FY_START_MONTH } from "./fiscal";

export const RANGE_KEYS = ["7d", "30d", "90d", "mtd", "fy"] as const;
export type RangeKey = (typeof RANGE_KEYS)[number];
export const DEFAULT_RANGE: RangeKey = "30d";
export const RANGE_PARAM = "range";
const DAY_MS = 86400e3;
const pad = (n: number) => String(n).padStart(2, "0");

export const RANGE_OPTIONS: { key: RangeKey; label: string }[] = [
  { key: "7d", label: "7 days" }, { key: "30d", label: "30 days" }, { key: "90d", label: "90 days" },
  { key: "mtd", label: "This month" }, { key: "fy", label: "This FY" },
];

export interface DateRange {
  key: RangeKey;
  /** Length of the window in IST calendar days, today included. */
  days: number;
  /** First and last IST day of the window, "YYYY-MM-DD" (inclusive). */
  from: string;
  to: string;
  /** Short noun for tiles: "30 days", "this month", "FY 2026-27". */
  short: string;
  /** Full wording for page captions: "Last 30 days (IST), 3 Nov to 2 Dec 2026". */
  label: string;
  /** "prior 30 days": what a delta compares against. */
  prior: string;
}

const isKey = (v: unknown): v is RangeKey => typeof v === "string" && (RANGE_KEYS as readonly string[]).includes(v);

/** Read ?range= (string or first of an array); anything unknown falls back to the default. */
export function rangeKeyOf(raw: string | string[] | undefined | null): RangeKey {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return isKey(v) ? v : DEFAULT_RANGE;
}

/** Resolve a range key against "now" (UTC ISO). Invalid "now" falls back to a 30 day shape with empty bounds. */
export function resolveRange(key: RangeKey, nowIso: string): DateRange {
  const p = istParts(nowIso);
  if (!p) return { key, days: 30, from: "", to: "", short: "30 days", label: "Last 30 days (IST)", prior: "prior 30 days" };
  const today = Date.UTC(p.y, p.mo - 1, p.d);
  let days: number, short: string, head: string;
  if (key === "mtd") { days = p.d; short = "this month"; head = "This month so far"; }
  else if (key === "fy") {
    const startYear = p.mo >= FY_START_MONTH ? p.y : p.y - 1;
    days = Math.round((today - Date.UTC(startYear, FY_START_MONTH - 1, 1)) / DAY_MS) + 1;
    short = `FY ${startYear}-${pad((startYear + 1) % 100)}`; head = `${short} so far`;
  } else { days = Number.parseInt(key, 10); short = `${days} days`; head = `Last ${days} days`; }
  const key2 = (ms: number) => { const d = new Date(ms); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; };
  const from = key2(today - (days - 1) * DAY_MS), to = key2(today);
  const fmt = (k: string) => fmtIstDate(`${k}T06:00:00Z`);
  return { key, days, from, to, short, label: `${head} (IST), ${fmt(from)} to ${fmt(to)}`, prior: `prior ${days} ${days === 1 ? "day" : "days"}` };
}

export const parseRange = (raw: string | string[] | undefined | null, nowIso: string): DateRange => resolveRange(rangeKeyOf(raw), nowIso);

/** Keep an existing "30 days" label in sync with the chosen range ("New leads, 30 days" -> "New leads, this month"). */
export const relabelWindow = (label: string, r: DateRange): string => label.replace(/\b30[- ]days?\b/i, r.short);

/** Is a "YYYY-MM-DD" day inside the range (inclusive)? */
export const dayInRange = (day: string, r: DateRange): boolean => day >= r.from && day <= r.to;
