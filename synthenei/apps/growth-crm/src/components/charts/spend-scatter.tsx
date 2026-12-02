"use client";
// Spend against leads, one point per campaign, with the median cost-per-lead as a guide line (AUD-200, UXA-067). A point under the
// line is dearer than the median. Outliers (over 1.5x the median, or money spent and no lead) are a different shape and are named
// under the chart, so they do not depend on colour or on hovering.
import { CartesianGrid, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from "recharts";
import { ChartFrame, Legend, TooltipBox, axisProps, useChartAnim, useFmt } from "./kit";
import type { ScoredPoint } from "@/lib/chart-data-200";

export function SpendScatter({ points, medianCpl, label, height = 280, leadsLabel = "Leads" }: { points: ScoredPoint[]; medianCpl: number | null; label: string; height?: number; leadsLabel?: string }) {
  const anim = useChartAnim();
  const inr = useFmt("inr"), inrC = useFmt("inrCompact");
  const maxSpend = points.reduce((m, p) => Math.max(m, p.spend), 0);
  const maxLeads = Math.max(1, points.reduce((m, p) => Math.max(m, p.leads), 0));
  // The guide runs from the origin to wherever it first leaves the plot.
  const endX = medianCpl ? Math.min(maxSpend, maxLeads * medianCpl) : 0;
  const normal = points.filter((p) => !p.outlier), out = points.filter((p) => p.outlier);
  return (
    <div>
      <Legend className="mb-2" items={[{ label: "Within 1.5x of median cost", color: "var(--chart-1)", marker: "circle" }, { label: "Costly or no leads", color: "var(--danger)", marker: "diamond" }]} />
      <ChartFrame label={label} height={height}>
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 8, right: 16, bottom: 4, left: -8 }}>
            <CartesianGrid />
            <XAxis type="number" dataKey="spend" name="Spend" domain={[0, maxSpend || 1]} tickFormatter={inrC} {...axisProps} />
            <YAxis type="number" dataKey="leads" name={leadsLabel} domain={[0, maxLeads]} allowDecimals={false} width={40} {...axisProps} />
            {medianCpl !== null && endX > 0 && <ReferenceLine segment={[{ x: 0, y: 0 }, { x: endX, y: endX / medianCpl }]} stroke="var(--ink-3)" strokeDasharray="5 4" />}
            <Tooltip cursor={false} content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const p = payload[0].payload as ScoredPoint;
              return <TooltipBox title={p.label} rows={[{ name: "Spend", value: inr(p.spend) }, { name: leadsLabel, value: String(p.leads) }, { name: "Cost per lead", value: p.cpl === null ? "No leads" : inr(p.cpl) }]} />;
            }} />
            <Scatter data={normal} fill="var(--chart-1)" shape="circle" {...anim} />
            <Scatter data={out} fill="var(--danger)" shape="diamond" {...anim} />
          </ScatterChart>
        </ResponsiveContainer>
      </ChartFrame>
      <p className="mt-2 text-12 text-ink-3">
        {medianCpl === null ? "No campaign has both spend and leads, so there is no median line." : `Dashed line: median cost per lead, ${inr(medianCpl)}.`}
        {out.length > 0 && ` Check: ${out.map((p) => `${p.label} (${p.cpl === null ? "no leads" : inr(p.cpl)})`).join(", ")}.`}
      </p>
    </div>
  );
}
