// Date-range control (AUD-165): a row of preset links. The choice lives in the URL (?range=30d) so it is shareable and every server
// widget on the page reads the same value; no client state, so it works before hydration. Other search params are kept.
import Link from "next/link";
import { cn } from "@/lib/utils";
import { RANGE_OPTIONS, RANGE_PARAM, DEFAULT_RANGE, type DateRange } from "@/lib/date-range";

export function hrefForRange(base: string, params: Record<string, string | string[] | undefined>, key: string): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) { if (k === RANGE_PARAM || v === undefined) continue; for (const x of Array.isArray(v) ? v : [v]) q.append(k, x); }
  if (key !== DEFAULT_RANGE) q.set(RANGE_PARAM, key);
  const s = q.toString();
  return s ? `${base}?${s}` : base;
}

export function DateRangeControl({ range, basePath, params = {}, className }: { range: DateRange; basePath: string; params?: Record<string, string | string[] | undefined>; className?: string }) {
  return (
    <div className={cn("flex flex-wrap items-center gap-x-4 gap-y-2", className)} data-testid="date-range">
      <nav aria-label="Date range" className="inline-flex flex-wrap gap-1 rounded-md border border-line bg-surface p-0.5">
        {RANGE_OPTIONS.map((o) => {
          const on = o.key === range.key;
          return (
            <Link key={o.key} href={hrefForRange(basePath, params, o.key)} scroll={false} aria-current={on ? "true" : undefined}
              className={cn("inline-flex min-h-8 items-center rounded px-3 text-[13px] font-medium", on ? "bg-accent text-accent-ink" : "text-ink-2 hover:bg-surface-2 hover:text-ink")}>{o.label}</Link>
          );
        })}
      </nav>
      <p className="text-[12px] text-ink-3" data-testid="date-range-label">{range.label}</p>
    </div>
  );
}
