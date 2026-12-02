// Platform overview visuals (AUD-200, UXA-070). Seats: a bullet bar per tenant (used against the plan limit; no cap means no bar, and
// says so). Leads: one small chart per tenant, each on its own scale, because workspaces of different verticals are not to be ranked
// against each other. A count that could not be read is "No data", never 0.
import { Chart } from "@/components/charts/chart";
import { num } from "@/lib/format";
import { cn } from "@/lib/utils";

export type SeatRow = { id: string; name: string; used: number; limit: number | null };

export function SeatBullets({ rows, children }: { rows: SeatRow[]; children: React.ReactNode }) {
  return (
    <Chart title="Seats used against plan limit" hideTitle columns={[{ key: "name", header: "Tenant" }, { key: "used", header: "Seats used", format: "num" }, { key: "limit", header: "Seat limit", format: "num" }]}
      rows={rows.map((r) => ({ name: r.name, used: r.used, limit: r.limit }))} isEmpty={rows.length === 0} empty={{ title: "No tenants yet" }}>
      {children}
    </Chart>
  );
}

export function SeatBullet({ used, limit }: { used: number; limit: number | null }) {
  const ratio = limit && limit > 0 ? used / limit : null;
  if (ratio === null) return <div className="text-12 text-ink-3">No seat limit on this plan</div>;
  return (
    <div className="relative h-2.5 rounded-full bg-paper-2" role="meter" aria-label="Seats used" aria-valuemin={0} aria-valuemax={limit ?? 0} aria-valuenow={used}>
      <div className={cn("h-full rounded-full", ratio >= 0.9 ? "bg-warn" : "bg-accent")} style={{ width: `${Math.min(100, ratio * 100)}%` }} />
      <span aria-hidden className="absolute -top-0.5 h-3.5 w-0.5 bg-ink" style={{ left: "90%" }} title="90% of the limit" />
    </div>
  );
}

export type LeadGroup = { tenant: string; workspaces: { id: string; name: string; leads: number | null }[] };

export function LeadMultiples({ groups }: { groups: LeadGroup[] }) {
  const table = groups.flatMap((g) => g.workspaces.map((w) => ({ name: `${g.tenant}: ${w.name}`, leads: w.leads })));
  return (
    <Chart title="New leads in the last 30 days by workspace" hideTitle columns={[{ key: "name", header: "Workspace" }, { key: "leads", header: "New leads, 30 days", format: "num" }]} rows={table}
      isEmpty={table.length === 0} empty={{ title: "No workspace counts available" }}>
      <div className="grid gap-4 sm:grid-cols-2" data-testid="lead-multiples">
        {groups.map((g) => {
          const max = g.workspaces.reduce((m, w) => Math.max(m, w.leads ?? 0), 0);
          return (
            <section key={g.tenant} aria-label={g.tenant} className="min-w-0">
              <h3 className="mb-1.5 truncate text-[12px] font-semibold text-ink">{g.tenant}</h3>
              <ul className="space-y-2">
                {g.workspaces.map((w) => (
                  <li key={w.id} className="text-[12px]">
                    <div className="mb-0.5 flex justify-between gap-2"><span className="truncate text-ink-2">{w.name}</span><span className="font-semibold text-ink num">{w.leads === null ? "No data" : num(w.leads)}</span></div>
                    <div className="h-2 rounded-full bg-paper-2" aria-hidden><div className="h-full rounded-full bg-chart-1" style={{ width: `${w.leads && max > 0 ? (w.leads / max) * 100 : 0}%` }} /></div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      <p className="mt-2 text-12 text-ink-3">Each tenant has its own scale; do not compare bar lengths across tenants.</p>
    </Chart>
  );
}
