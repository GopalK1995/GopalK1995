"use client";
// Client halves of the home dashboard: every chart sits in <Chart> (AUD-189) so the same numbers are available as a real table.
// Strings arrive as props (resolved on the server), numbers arrive as plain data.
import { Chart } from "@/components/charts/chart";
import { type ChartTableLabels, type TableColumn, type TableRow } from "@/components/charts/chart-table";
import { MonthRuler } from "@/components/charts/lazy";
import type { RulerLabels, RulerPoint } from "@/components/charts/month-ruler";
import { PairedTrend } from "@/components/charts/lazy";
import type { PairedPoint } from "@/components/charts/paired-trend";
import { LineTrend } from "@/components/charts/lazy";
import { ShareBars } from "@/components/charts/share-bars";
import { Funnel } from "@/components/charts/funnel";
import { HBar } from "@/components/charts/lazy";
import type { HBarRow } from "@/components/charts/hbar";
import { useFormatLocale } from "@/lib/use-formatters";
import { num } from "@/lib/format";

export function RulerChart({ points, today, aria, caption, dayHeader, labels, tableLabels }: {
  points: RulerPoint[]; today: number; aria: string; caption: string; dayHeader: string; labels: RulerLabels; tableLabels: ChartTableLabels;
}) {
  const cols: TableColumn[] = [
    { key: "day", header: dayHeader }, { key: "actual", header: labels.actual, format: "inrCompact" },
    { key: "forecast", header: labels.forecast, format: "inrCompact" }, { key: "pace", header: labels.pace, format: "inrCompact" },
  ];
  const rows: TableRow[] = points.map((p) => ({ ...p, day: String(p.day) }));
  return (
    <Chart hideTitle isEmpty={false} title={caption} columns={cols} rows={rows} labels={tableLabels}>
      <MonthRuler data={points} today={today} label={aria} labels={labels} />
    </Chart>
  );
}

export function PairedChart({ data, aLabel, bLabel, aria, caption, weekHeader, tableLabels, single }: {
  data: PairedPoint[]; aLabel: string; bLabel: string; aria: string; caption: string; weekHeader: string; tableLabels: ChartTableLabels;
  /** Copy for fewer than two weeks of data (UX2-04): a labelled stat instead of a lone dot. */
  /** Plain strings only (this is a client component): `one` holds a "{week}" placeholder. */
  single?: { one: string; note: string; none: string };
}) {
  const cols: TableColumn[] = [{ key: "week", header: weekHeader }, { key: "a", header: aLabel, format: "num" }, { key: "b", header: bLabel, format: "num" }];
  const points = data.filter((d) => d.a !== null || d.b !== null);
  const stat = single && points.length < 2;
  const loc = useFormatLocale();
  return (
    <Chart hideTitle isEmpty={false} title={caption} columns={cols} rows={data.map((d) => ({ ...d }))} labels={tableLabels}>
      {stat ? (
        <div data-testid="pvo-single" className="rounded-sm border border-line px-4 py-3">
          {points.length === 0 ? <p className="text-[13px] text-ink-3">{single.none}</p> : (
            <>
              <div className="text-[12px] font-medium text-ink-3">{single.one.replace("{week}", points[0].week)}</div>
              <dl className="mt-1 flex flex-wrap gap-x-6 gap-y-1">
                {([["a", aLabel], ["b", bLabel]] as const).filter(([k]) => points[0][k] !== null).map(([k, name]) => (
                  <div key={k}><dt className="text-[12px] text-ink-3">{name}</dt><dd className="num-mono text-[22px] font-bold leading-7 text-ink">{num(points[0][k] as number, loc)}</dd></div>
                ))}
              </dl>
              <p className="mt-1.5 text-[12px] leading-4 text-ink-3">{single.note}</p>
            </>
          )}
        </div>
      ) : <PairedTrend data={data} aLabel={aLabel} bLabel={bLabel} noData={tableLabels.noData} label={aria} />}
    </Chart>
  );
}

export function PerDayChart({ data, aria, caption, labels, dateHeader, tableLabels }: {
  data: { date: string; leads: number; avg: number }[]; aria: string; caption: string; labels: { bar: string; avg: string }; dateHeader: string; tableLabels: ChartTableLabels;
}) {
  const cols: TableColumn[] = [{ key: "date", header: dateHeader }, { key: "leads", header: labels.bar, format: "num" }, { key: "avg", header: labels.avg }];
  return (
    <Chart hideTitle isEmpty={false} title={caption} columns={cols} rows={data} labels={tableLabels}>
      <LineTrend label={aria} height={220} yFormat="num" data={data}
        series={[{ key: "leads", label: labels.bar, color: "var(--seq-1)", bar: true }, { key: "avg", label: labels.avg, color: "var(--chart-1)" }]} />
    </Chart>
  );
}

export function MixChart({ data, aria, caption, center, header, countHeader, tableLabels }: {
  data: { key: string; label: string; n: number }[]; aria: string; caption: string; center: { value: string; label: string }; header: string; countHeader: string; tableLabels: ChartTableLabels;
}) {
  return (
    <Chart hideTitle isEmpty={false} title={caption} columns={[{ key: "label", header }, { key: "n", header: countHeader, format: "num" }]} rows={data} labels={tableLabels}>
      <ShareBars label={aria} data={data} total={center} fill />
    </Chart>
  );
}

export function FunnelChart({ steps, caption, headers, tableLabels }: {
  steps: { key: string; label: string; n: number; step: number; cum: number }[]; caption: string; headers: { step: string; count: string; rate: string; vsPrev?: string }; tableLabels: ChartTableLabels;
}) {
  const rows: TableRow[] = steps.map((s) => ({ label: s.label, n: s.n, rate: Number.isFinite(s.step) ? s.step : null }));
  return (
    <Chart hideTitle isEmpty={false} title={caption} columns={[{ key: "label", header: headers.step }, { key: "n", header: headers.count, format: "num" }, { key: "rate", header: headers.rate, format: "pct0" }]} rows={rows} labels={tableLabels}>
      <Funnel steps={steps} mutedSteps={0} note={null} lowN={0} wrapLabels highlightDrops rateHeading={headers.vsPrev} stepHeading={headers.vsPrev ? headers.step : undefined} />
    </Chart>
  );
}

export function CostChart({ data, aria, caption, headers, valueLabel, tableLabels }: {
  data: HBarRow[]; aria: string; caption: string; headers: { campaign: string; cost: string }; valueLabel: string; tableLabels: ChartTableLabels;
}) {
  return (
    <Chart hideTitle isEmpty={false} title={caption} columns={[{ key: "label", header: headers.campaign }, { key: "value", header: headers.cost, format: "inr" }]} rows={data} labels={tableLabels}>
      <HBar label={aria} data={data} format="inr" highlight={data[0]?.label} labelWidth={150} valueLabel={valueLabel} />
    </Chart>
  );
}
