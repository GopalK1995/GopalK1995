// Audit events per day, stacked by where they came from (AUD-200, UXA-069), so job noise and people are told apart at a glance.
// Built from exactly the rows the table below shows (the current page and filters), and says so. Each source name filters the log.
import Link from "next/link";
import { Chart } from "@/components/charts/chart";
import { Marker, MARKER_SHAPES } from "@/components/charts/marker";
import { SERIES } from "@/components/charts/kit";
import { dailyBySource } from "@/lib/chart-data-200";
import { fmtDate, num } from "@/lib/format";

export function AuditActivity({ rows, hasMore, hrefFor, labelFor = (s) => s }: { rows: { at: string; source: string }[]; hasMore: boolean; hrefFor: (source: string) => string; labelFor?: (source: string) => string }) {
  const { days, sources } = dailyBySource(rows);
  const max = days.reduce((m, d) => Math.max(m, d.total), 0);
  const color = (i: number) => SERIES[i % SERIES.length];
  const table = days.map((d) => ({ day: fmtDate(`${d.day}T06:00:00Z`), total: d.total, ...Object.fromEntries(sources.map((s) => [`s_${s}`, d.by[s] ?? 0])) }));
  const n = days.reduce((a, d) => a + d.total, 0);
  return (
    <div className="mb-4 rounded-md border border-line bg-surface p-4" data-testid="audit-activity">
      <Chart title="Activity per day by source" headingAs="h2" n={n} lowN={0} question={hasMore ? `Counts the ${n} events on this page only; older events are on the next pages.` : `Counts the ${n} events listed below.`}
        columns={[{ key: "day", header: "Day" }, { key: "total", header: "Events", format: "num" }, ...sources.map((s) => ({ key: `s_${s}`, header: labelFor(s), format: "num" as const }))]} rows={table}
        isEmpty={n === 0} empty={{ title: "No events match these filters" }}>
        <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-[12px]" aria-label="Filter by source">
          {sources.map((s, i) => <li key={s}><Link href={hrefFor(s)} className="inline-flex items-center gap-1.5 text-ink-2 hover:text-accent hover:underline"><Marker shape={MARKER_SHAPES[i % MARKER_SHAPES.length]} color={color(i)} />{labelFor(s)}</Link></li>)}
        </ul>
        <ul className="space-y-1.5" aria-label="Audit events per day">
          {days.map((d) => (
            <li key={d.day} className="grid grid-cols-[72px_minmax(0,1fr)_32px] items-center gap-3 text-[12px]">
              <span className="text-ink-2">{fmtDate(`${d.day}T06:00:00Z`)}</span>
              <span className="flex h-3.5 gap-px rounded-[3px] bg-paper-2">
                {sources.map((s, i) => (d.by[s] ? <span key={s} className="block h-full first:rounded-s-[3px]" title={`${labelFor(s)}: ${d.by[s]}`} style={{ width: `${(d.by[s] / max) * 100}%`, background: color(i) }} /> : null))}
              </span>
              <span className="text-end font-semibold text-ink num">{num(d.total)}</span>
            </li>
          ))}
        </ul>
      </Chart>
    </div>
  );
}
