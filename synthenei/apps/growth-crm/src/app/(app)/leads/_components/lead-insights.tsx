// Two small visuals above the leads table (AUD-198, UXB-077): how old the open queue is (and how much of each age is breaching its
// SLA), and which source brings leads to which stage. Collapsed by default so the table keeps the first screen. Counts come from the
// same RLS-scoped, view-independent lead set as the tab counts, so they never disagree with the list. A lead without a usable
// created date is left out of the age chart and the footnote says how many.
import { Chart } from "@/components/charts/chart";
import { BucketBars } from "@/components/charts/bucket-bars";
import { HeatGrid } from "@/components/charts/heat-grid";
import { LEAD_AGE_BOUNDS, ageDays, bucketize, crossCount } from "@/lib/chart-data";

export type InsightLead = { createdAt: string; open: boolean; breached: boolean; source: string; stage: string };

export function leadAgeRows(leads: Pick<InsightLead, "createdAt" | "open" | "breached">[], nowMs: number) {
  const open = leads.filter((l) => l.open);
  const aged = open.map((l) => ({ d: ageDays(l.createdAt, nowMs), breached: l.breached }));
  const { counts, skipped } = bucketize(aged.map((a) => a.d), LEAD_AGE_BOUNDS);
  const breached = LEAD_AGE_BOUNDS.map((b) => aged.filter((a) => a.breached && a.d !== null && a.d >= b.min && a.d < b.max).length);
  return { counts, breached, skipped, total: open.length - skipped };
}

export function LeadInsights({ leads, nowMs, stages }: { leads: InsightLead[]; nowMs: number; stages: { key: string; label: string }[] }) {
  if (leads.length === 0) return null;
  const age = leadAgeRows(leads, nowMs);
  const tones = ["ok", "accent", "warn", "danger"] as const;
  const ageRows = LEAD_AGE_BOUNDS.map((b, i) => ({ key: b.key, label: b.label, n: age.counts[i], tone: tones[i], sub: age.breached[i] ? `${age.breached[i]} past SLA` : undefined }));
  const grid = crossCount(leads.map((l) => ({ row: l.source, col: l.stage })), stages.map((s) => s.key));
  const gridTable = grid.rows.map((r) => ({ source: r, ...Object.fromEntries(stages.map((s) => [s.key, grid.cells[r][s.key] ?? 0])) }));
  return (
    <details className="mb-4 rounded-md border border-line bg-surface" data-testid="lead-insights">
      <summary className="cursor-pointer select-none px-4 py-2.5 text-[13px] font-medium text-ink-2">Insights: queue age and source by stage</summary>
      <div className="grid gap-6 border-t border-line p-4 lg:grid-cols-2">
        <Chart title="How old is the open queue?" headingAs="h2" n={age.total} lowN={0} source="Leads you can see"
          columns={[{ key: "age", header: "Age" }, { key: "n", header: "Open leads", format: "num" }, { key: "breached", header: "Past SLA", format: "num" }]}
          rows={ageRows.map((r, i) => ({ age: r.label, n: r.n, breached: age.breached[i] }))} isEmpty={age.total === 0} empty={{ title: "No open leads", body: "Every lead you can see is won or lost." }}>
          <BucketBars rows={ageRows} label="Open leads by age" footnote={age.skipped ? `${age.skipped} without a usable created date are not shown.` : undefined} />
        </Chart>
        <Chart title="Which source brings leads to which stage?" headingAs="h2" n={grid.total} lowN={0} source="Leads you can see"
          columns={[{ key: "source", header: "Source" }, ...stages.map((s) => ({ key: s.key, header: s.label, format: "num" as const }))]} rows={gridTable}>
          <HeatGrid rows={grid.rows} cols={stages} cells={grid.cells} max={grid.max} label="Leads by source and stage" rowHeader="Source" />
        </Chart>
      </div>
    </details>
  );
}
