"use client";
import { Area, Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useFmt, type Fmt, ChartFrame, Legend, TooltipBox, axisProps, useChartAnim } from "./kit";
import { fmtDate } from "@/lib/format";

/**
 * About six evenly spaced x ticks (always first and last), with repeated labels dropped (AUD-194, VIZ-016/017): two points on the same
 * calendar day, or a short week list, must not print "12 Nov, 12 Nov, 13 Nov" or crowd the axis.
 */
export function evenTicks(values: string[], label: (v: string) => string, max = 6): string[] {
  if (values.length <= 1) return values.slice();
  const n = Math.min(max, values.length);
  const idx = [...new Set(Array.from({ length: n }, (_, i) => Math.round((i * (values.length - 1)) / (n - 1))))];
  const seen = new Set<string>(), out: string[] = [];
  for (const i of idx) { const l = label(values[i]); if (!seen.has(l)) { seen.add(l); out.push(values[i]); } }
  return out;
}

export type LineSeries = { key: string; label: string; color: string; dashed?: boolean; area?: boolean; bar?: boolean };
/** Trend line(s) over dates. One y-axis only; series of different units go in separate charts. */
export function LineTrend({ data, series, height = 240, label, yFormat: yKey = "num", xKey = "date", legend = true, endLabel = true }: {
  data: Record<string, number | string | null>[]; series: LineSeries[]; height?: number; label: string; yFormat?: Fmt; xKey?: string; legend?: boolean; endLabel?: boolean;
}) {
  const anim = useChartAnim();
  const yFormat = useFmt(yKey);
  const xLabel = (v: string) => (/^\d{4}-\d{2}-\d{2}/.test(v) ? fmtDate(v + "T06:00:00Z") : v);
  const ticks = evenTicks(data.map((d) => String(d[xKey] ?? "")), xLabel);
  return (
    <div>
      {legend && series.length > 1 && <Legend className="mb-3" items={series.map((s) => ({ label: s.label, color: s.color, shape: s.bar ? "dot" : s.dashed ? "dash" : "line" }))} />}
      <ChartFrame label={label} height={height}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: endLabel ? 36 : 8, bottom: 0, left: -8 }}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey={xKey} {...axisProps} ticks={ticks} interval={0} tickFormatter={xLabel} />
            <YAxis {...axisProps} width={44} tickFormatter={yFormat} allowDecimals={false} />
            <Tooltip cursor={{ stroke: "var(--line-strong)", strokeWidth: 1 }} content={({ active, payload, label: l }) => active && payload?.length ? (
              <TooltipBox title={typeof l === "string" && /^\d{4}-/.test(l) ? fmtDate(l + "T06:00:00Z") : l} rows={series.map((s) => ({ name: s.label, color: s.color, dash: true, value: (() => { const v = payload.find((p) => p.dataKey === s.key)?.value; return v === null || v === undefined || !Number.isFinite(Number(v)) ? "No data" : yFormat(Number(v)); })() }))} />
            ) : null} />
            {series.filter((s) => s.area).map((s) => <Area key={s.key + "-a"} dataKey={s.key} type="monotone" fill={s.color} fillOpacity={0.08} stroke="none" {...anim} tooltipType="none" />)}
            {series.filter((s) => s.bar).map((s) => <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color} maxBarSize={6} radius={[2, 2, 0, 0]} {...anim} />)}
            {series.filter((s) => !s.bar).map((s) => (
              <Line key={s.key} dataKey={s.key} name={s.label} type="monotone" stroke={s.color} strokeWidth={2} strokeDasharray={s.dashed ? "5 4" : undefined} dot={false}
                activeDot={{ r: 4, stroke: "var(--surface)", strokeWidth: 2 }} {...anim}
                label={endLabel ? ((p: { index?: number; x?: number | string; y?: number | string; value?: number | string }) => p.index === data.length - 1 && p.value !== null && p.value !== undefined && Number.isFinite(Number(p.value)) ? <text x={Number(p.x) + 6} y={Number(p.y) + 4} fontSize={12} fontWeight={600} fill="var(--ink-2)" className="num">{yFormat(Number(p.value))}</text> : <g />) as never : undefined} />
            ))}
          </ComposedChart>
        </ResponsiveContainer>
      </ChartFrame>
    </div>
  );
}
