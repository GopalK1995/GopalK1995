// Counted buckets as horizontal bars (AUD-198): overdue age, lead age, response time. Plain CSS, server-renderable, no recharts.
// The zero baseline is shared, so length is the encoding; tone adds meaning (late is red) but never carries it alone, because every
// row prints its count. Wrap in <Chart> for the table view, generated summary and empty state.
import { num } from "@/lib/format";
import { cn } from "@/lib/utils";

export type Tone = "neutral" | "accent" | "ok" | "warn" | "danger";
export type BucketRow = { key: string; label: string; n: number; tone?: Tone; sub?: string };
const TONE: Record<Tone, string> = { neutral: "bg-chart-muted", accent: "bg-accent", ok: "bg-success", warn: "bg-warn", danger: "bg-danger" };

export function BucketBars({ rows, label, className, footnote }: { rows: BucketRow[]; label: string; className?: string; footnote?: string }) {
  const max = rows.reduce((m, r) => Math.max(m, Number.isFinite(r.n) ? r.n : 0), 0);
  return (
    <ul aria-label={label} className={cn("space-y-1.5", className)}>
      {rows.map((r) => {
        const n = Number.isFinite(r.n) && r.n > 0 ? r.n : 0;
        return (
          <li key={r.key} className="grid grid-cols-[minmax(96px,140px)_minmax(0,1fr)_auto] items-center gap-3 text-[12px]">
            <span className="truncate text-ink-2" title={r.label}>{r.label}</span>
            <span className="h-3.5 rounded-[3px] bg-paper-2"><span className={cn("block h-full rounded-[3px]", TONE[r.tone ?? "accent"])} style={{ width: `${max > 0 ? Math.max(n > 0 ? 2 : 0, (n / max) * 100) : 0}%` }} /></span>
            <span className="text-end num"><span className="font-semibold text-ink">{num(n)}</span>{r.sub && <span className="ms-2 text-ink-3">{r.sub}</span>}</span>
          </li>
        );
      })}
      {footnote && <li className="pt-1 text-12 text-ink-3">{footnote}</li>}
    </ul>
  );
}
