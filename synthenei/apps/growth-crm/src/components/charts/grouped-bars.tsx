"use client";
// Grouped columns: one group per axis, one bar per series. Replaces the radar (AUD-195, VIZ-008): bars on a common baseline are read
// by length, a radar polygon by area, and area misleads. Series differ by a fixed marker shape in the legend as well as by colour.
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartFrame, Legend, TooltipBox, axisProps, useChartAnim } from "./kit";
import { MARKER_SHAPES } from "./marker";

export type GroupedSeries = { key: string; label: string; color: string };
export function GroupedBars({ data, series, label, height = 280, max = 100, unit = " / 100", xKey = "axis" }: {
  data: Record<string, number | string>[]; series: GroupedSeries[]; label: string; height?: number; max?: number; unit?: string; xKey?: string;
}) {
  const anim = useChartAnim();
  return (
    <div>
      <Legend className="mb-2" items={series.map((s, i) => ({ label: s.label, color: s.color, marker: MARKER_SHAPES[i % MARKER_SHAPES.length] }))} />
      <ChartFrame label={label} height={height}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -16 }} barCategoryGap="22%" barGap={3}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey={xKey} {...axisProps} interval={0} tick={{ fontSize: 12, fill: "var(--ink-2)" }} />
            <YAxis {...axisProps} width={40} domain={[0, max]} tickCount={3} allowDecimals={false} />
            <Tooltip cursor={{ fill: "var(--paper-2)" }} content={({ active, payload, label: l }) => active && payload?.length ? (
              <TooltipBox title={l} rows={series.map((s) => ({ name: s.label, color: s.color, value: `${payload.find((p) => p.dataKey === s.key)?.value ?? "No data"}${unit}` }))} />
            ) : null} />
            {series.map((s) => <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color} radius={[3, 3, 0, 0]} maxBarSize={22} {...anim} />)}
          </BarChart>
        </ResponsiveContainer>
      </ChartFrame>
    </div>
  );
}
