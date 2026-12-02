"use client";
// <Chart> around the spend-vs-leads scatter (AUD-200). Recharts is loaded only when it paints (see lazy.tsx).
import { Chart } from "./chart";
import { SpendScatter } from "./lazy";
import type { ScoredPoint } from "@/lib/chart-data-200";

export function SpendLeads({ points, medianCpl, excluded, title, question, campaignHeader, leadsLabel, period }: {
  points: ScoredPoint[]; medianCpl: number | null; excluded: number; title: string; question: string; campaignHeader: string; leadsLabel: string; period?: string;
}) {
  const rows = points.map((p) => ({ label: p.label, spend: p.spend, leads: p.leads, cpl: p.cpl }));
  return (
    <Chart title={title} question={`${question}${excluded ? ` ${excluded} with no spend ${excluded === 1 ? "is" : "are"} not plotted.` : ""}`} headingAs="h2" period={period} n={points.length} lowN={0}
      columns={[{ key: "label", header: campaignHeader }, { key: "spend", header: "Spend", format: "inr" }, { key: "leads", header: leadsLabel, format: "num" }, { key: "cpl", header: "Cost per lead", format: "inr" }]}
      rows={rows} isEmpty={points.length === 0} empty={{ title: "No campaign has spend in this period" }} height={280}>
      <SpendScatter points={points} medianCpl={medianCpl} leadsLabel={leadsLabel} label={`${title}. ${points.map((p) => `${p.label}: ${p.leads} ${leadsLabel.toLowerCase()}`).join(", ")}`} />
    </Chart>
  );
}
