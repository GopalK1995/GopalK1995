"use client";
// Pipeline "Charts" view: stage funnel with conversion, value by stage, and a month filter. Recharts, interactive tooltips, motion on the filter.
import { useMemo, useState } from "react";
import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Segmented } from "@/components/ui/tabs";
import { useFormatters } from "@/lib/use-formatters";
import type { BoardStage, DealCard } from "./board";

type Range = "all" | "this" | "last";
const monthKey = (iso: string) => iso.slice(0, 7);
const shift = (ym: string, by: number) => { const [y, m] = ym.split("-").map(Number); const d = new Date(Date.UTC(y, m - 1 + by, 1)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`; };

export function PipelineCharts({ deals, stages, today }: { deals: DealCard[]; stages: BoardStage[]; today: string }) {
  const { inrCompact } = useFormatters();
  const [range, setRange] = useState<Range>("all");
  const cur = monthKey(today);
  const rows = useMemo(() => {
    const keep = range === "all" ? deals : deals.filter((d) => monthKey(d.close) === (range === "this" ? cur : shift(cur, -1)));
    const open = stages.filter((s) => s.outcome !== "lost");
    const reached = (i: number) => keep.filter((d) => { const st = stages.find((s) => s.key === d.stage); return st && st.outcome !== "lost" && open.findIndex((o) => o.key === d.stage) >= i; }).length;
    return open.map((s, i) => {
      const n = reached(i), prev = i === 0 ? n : reached(i - 1);
      return { key: s.key, label: s.label, n, pct: prev ? Math.round((n / prev) * 100) : null, value: keep.filter((d) => d.stage === s.key).reduce((a, d) => a + d.value, 0) };
    });
  }, [deals, stages, range, cur]);
  const total = rows[0]?.n ?? 0;
  const last = rows[rows.length - 1];
  const overall = total && last ? Math.round((last.n / total) * 100) : null;
  const tip = { contentStyle: { borderRadius: 12, border: "1px solid var(--color-line)", boxShadow: "0 12px 28px -16px rgba(0,0,0,.3)", fontSize: 12 } } as const;
  return (
    <div className="grid gap-4" data-testid="pipeline-charts">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-ink">Stage conversion</h2>
          <p className="text-[12px] text-ink-3">{total ? `${total} ${total === 1 ? "deal" : "deals"} entered, ${overall ?? 0}% reached ${last?.label}. Hover a bar for detail.` : "No deals in this period."}</p>
        </div>
        <Segmented label="Period" value={range} onChange={setRange} options={[{ value: "all", label: "All time" }, { value: "this", label: "This month" }, { value: "last", label: "Last month" }]} />
      </div>
      {!total ? (
        <div className="grid place-items-center rounded-card border border-dashed border-line bg-surface py-16 text-center text-[13px] text-ink-3">No deals closing in this period. Try All time, or add a deal from the board.</div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="rounded-card border border-line bg-surface p-4" aria-label="Deals that reached each stage">
            <h3 className="mb-2 text-[14px] font-semibold text-ink">Deals that reached each stage</h3>
            <div className="h-[320px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={rows} layout="vertical" margin={{ left: 8, right: 56 }}>
                  <XAxis type="number" hide domain={[0, "dataMax"]} />
                  <YAxis type="category" dataKey="label" width={110} tickLine={false} axisLine={false} tick={{ fontSize: 12 }} />
                  <Tooltip {...tip} cursor={{ fill: "rgba(0,0,0,.04)" }} formatter={(v, _n, p) => [`${v} deals${p.payload.pct !== null ? ` (${p.payload.pct}% of previous stage)` : ""}`, "Reached"]} />
                  <Bar dataKey="n" radius={[0, 8, 8, 0]} isAnimationActive animationDuration={450}>
                    {rows.map((r, i) => <Cell key={r.key} fill={i === rows.length - 1 ? "var(--color-success)" : "var(--color-pill)"} />)}
                    <LabelList dataKey="n" position="right" style={{ fontSize: 12, fontWeight: 600 }} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
          <section className="rounded-card border border-line bg-surface p-4" aria-label="Open value by stage">
            <h3 className="mb-2 text-[14px] font-semibold text-ink">Value sitting in each stage</h3>
            {rows.every((r) => !r.value) ? (
              <div className="grid h-[320px] place-items-center rounded-card bg-surface-2 text-center text-[13px] text-ink-3">No deal value recorded yet. Add a value to a deal and it shows here.</div>
            ) : (
            <div className="h-[320px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={rows} margin={{ top: 16 }}>
                  <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11 }} interval={0} />
                  <YAxis hide />
                  <Tooltip {...tip} cursor={{ fill: "rgba(0,0,0,.04)" }} formatter={(v) => [inrCompact(Number(v)), "Value"]} />
                  <Bar dataKey="value" fill="var(--color-ink)" radius={[8, 8, 0, 0]} isAnimationActive animationDuration={450}>
                    <LabelList dataKey="value" position="top" formatter={(v: unknown) => inrCompact(Number(v))} style={{ fontSize: 11, fontWeight: 600 }} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
