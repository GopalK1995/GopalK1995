"use client";
// Share of a whole as sorted horizontal bars. Replaces the donut (AUD-195, VIZ-022): length on a shared baseline is read more
// accurately than arc angle, and the sort puts the answer ("which is biggest") first. No recharts, so no lazy wrapper is needed.
import { useFmt, type Fmt, OTHER, SERIES } from "./kit";
import { pct } from "@/lib/format";
import { cn } from "@/lib/utils";

export type ShareRow = { key: string; label: string; n: number; color?: string };

/** Largest first; a row keyed "other" always goes last; at most `limit` rows (callers fold the tail into "Other"). Negative or non-finite values count as 0. */
export function rankShares(data: ShareRow[], limit = 5): ShareRow[] {
  const clean = data.map((r) => ({ ...r, n: Number.isFinite(r.n) && r.n > 0 ? r.n : 0 }));
  const head = clean.filter((r) => r.key !== "other").sort((a, b) => b.n - a.n);
  return [...head, ...clean.filter((r) => r.key === "other")].slice(0, limit);
}

export function ShareBars({ data, label, total, format: fKey = "num", limit = 5, className, fill = false }: {
  data: ShareRow[]; label: string;
  /** Headline under the bars, e.g. { value: "1.2k", label: "sessions" }. */
  total?: { value: string; label: string };
  format?: Fmt; limit?: number; className?: string;
  /** Roomier rows (taller bars, wider gaps) so a short list holds its own beside a taller card (UX2-05). */
  fill?: boolean;
}) {
  const format = useFmt(fKey);
  const rows = rankShares(data, limit);
  const sum = rows.reduce((a, r) => a + r.n, 0);
  const top = rows.reduce((a, r) => Math.max(a, r.n), 0);
  const color = (r: ShareRow, i: number) => r.color ?? (r.key === "other" ? OTHER : SERIES[i % SERIES.length]);
  return (
    <div className={cn("@container", className)}>
      <ol role="img" aria-label={label} className={fill ? "space-y-4" : "space-y-2"}>
        {rows.map((r, i) => (
          <li key={r.key} className="grid grid-cols-[minmax(72px,112px)_1fr_auto] items-center gap-3 text-[12px]">
            <span className="truncate text-ink-2" title={r.label}>{r.label}</span>
            <span className={cn(fill ? "h-4" : "h-3", "rounded-[3px] bg-paper-2")}><span className="block h-full rounded-[3px]" style={{ width: `${top > 0 ? (r.n / top) * 100 : 0}%`, background: color(r, i) }} /></span>
            <span className="text-end num"><span className="font-semibold text-ink">{format(r.n)}</span>{" "}<span className="ms-1.5 inline-block min-w-12 text-ink-3">{sum > 0 ? `(${pct(r.n / sum, 0)})` : "No data"}</span></span>
          </li>
        ))}
      </ol>
      {total && <p className="mt-3 text-12 text-ink-3"><span className="num font-semibold text-ink-2">{total.value}</span> {total.label}</p>}
    </div>
  );
}
