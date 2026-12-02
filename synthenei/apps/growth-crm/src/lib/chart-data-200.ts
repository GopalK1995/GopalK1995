// Pure helpers behind the AUD-200 visuals (spend vs leads, sync timeline, audit activity). Same data-truth rule as chart-data.ts:
// a missing or non-finite input is left out and counted, never turned into 0.
import { median } from "./chart-data";

export type SpendPoint = { id: string; label: string; spend: number; leads: number };
export type ScoredPoint = SpendPoint & { cpl: number | null; outlier: boolean };

/** Median cost per lead over campaigns that spent money and got leads. An outlier costs more than 1.5x the median per lead, or spent with no lead at all. */
export function spendVsLeads(points: SpendPoint[]): { points: ScoredPoint[]; medianCpl: number | null; excluded: number } {
  const usable = points.filter((p) => Number.isFinite(p.spend) && Number.isFinite(p.leads) && p.spend > 0 && p.leads >= 0);
  const medianCpl = median(usable.filter((p) => p.leads > 0).map((p) => p.spend / p.leads));
  return {
    medianCpl, excluded: points.length - usable.length,
    points: usable.map((p) => {
      const cpl = p.leads > 0 ? p.spend / p.leads : null;
      return { ...p, cpl, outlier: cpl === null || (medianCpl !== null && cpl > medianCpl * 1.5) };
    }),
  };
}

export type RunDot = { id: string; at: string; status: "success" | "partial" | "failed" };
export type Strip = { key: string; label: string; dots: (RunDot & { pos: number })[]; lastGood: string | null };

/** Place each run on a shared time axis (0..100). A connector with no readable run is left out. */
export function syncStrips(runs: (RunDot & { source: string })[], label: (source: string) => string): { strips: Strip[]; from: string | null; to: string | null } {
  const ok = runs.filter((r) => Number.isFinite(new Date(r.at).getTime()));
  if (!ok.length) return { strips: [], from: null, to: null };
  const times = ok.map((r) => new Date(r.at).getTime());
  const lo = Math.min(...times), hi = Math.max(...times);
  const by = new Map<string, (RunDot & { pos: number })[]>();
  for (const r of ok) {
    const pos = hi === lo ? 100 : ((new Date(r.at).getTime() - lo) / (hi - lo)) * 100;
    const list = by.get(r.source) ?? [];
    list.push({ id: r.id, at: r.at, status: r.status, pos });
    by.set(r.source, list);
  }
  const strips = [...by.entries()].map(([key, dots]) => {
    dots.sort((a, b) => a.at.localeCompare(b.at));
    return { key, label: label(key), dots, lastGood: [...dots].reverse().find((d) => d.status === "success")?.at ?? null };
  });
  return { strips, from: new Date(lo).toISOString(), to: new Date(hi).toISOString() };
}

export type DayStack = { day: string; total: number; by: Record<string, number> };
/** Events per IST day per source, oldest day first. Days without events inside the range are not invented. */
export function dailyBySource(events: { at: string; source: string }[]): { days: DayStack[]; sources: string[] } {
  const days = new Map<string, DayStack>();
  const sources = new Map<string, number>();
  for (const e of events) {
    const t = new Date(e.at).getTime();
    if (!Number.isFinite(t)) continue;
    const day = new Date(t + 5.5 * 3600e3).toISOString().slice(0, 10);
    const d = days.get(day) ?? { day, total: 0, by: {} };
    d.total++;
    d.by[e.source] = (d.by[e.source] ?? 0) + 1;
    days.set(day, d);
    sources.set(e.source, (sources.get(e.source) ?? 0) + 1);
  }
  return {
    days: [...days.values()].sort((a, b) => a.day.localeCompare(b.day)),
    sources: [...sources.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([s]) => s),
  };
}
