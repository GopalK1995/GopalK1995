"use client";
// Who is behind? One bullet bar per rep: won this month against target, with the tick for where the month should be by today
// (AUD-200, UXA-060). A rep without a target shows the won figure and "No target set", never a bar measured against zero.
// The same rows are the table view. Strings arrive as props, resolved on the server.
import { Chart } from "@/components/charts/chart";
import type { ChartTableLabels } from "@/components/charts/chart-table";
import { TargetBar } from "@/components/charts/target";

export type TeamRow = { id: string; name: string; won: number; target: number | null };

export function TeamChart({ rows, pace, caption, headers, tableLabels }: {
  rows: TeamRow[]; pace: number; caption: string; headers: { rep: string; won: string; target: string; attain: string }; tableLabels: ChartTableLabels;
}) {
  return (
    <Chart hideTitle isEmpty={false} title={caption} labels={tableLabels}
      columns={[{ key: "name", header: headers.rep }, { key: "won", header: headers.won, format: "inr" }, { key: "target", header: headers.target, format: "inr" }, { key: "attain", header: headers.attain, format: "pct0" }]}
      rows={rows.map((r) => ({ name: r.name, won: r.won, target: r.target, attain: r.target ? r.won / r.target : null }))}>
      <ul className="space-y-3" data-testid="team-bullets">
        {rows.map((r) => <li key={r.id}><TargetBar label={r.name} value={r.won} target={r.target ?? Number.NaN} pace={pace} format="inr" /></li>)}
      </ul>
    </Chart>
  );
}
