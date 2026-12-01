// AUD-127. Pure view logic for the integrations list: one status word and one action per connector, summary counts, filtering and grouping.
// Owner decision (1 Dec 2026): there is NO "Coming soon" anywhere. Every connector in the catalogue is presented as connectable; where the
// connector code is not built yet it is shown honestly as "Not connected" with a "Request access" action, never hidden and never labelled soon.
import type { ChipState } from "@/lib/connectors/core/status";
import type { ConnectorRowView } from "./types";

/** The only three words a row may show. */
export type DisplayStatus = "connected" | "attention" | "not_connected";
/** The one action a row offers. */
export type RowAction = "manage" | "reconnect" | "connect" | "request";

/** The chip look (colour and icon) for a status word. */
export const chipForStatus = (s: DisplayStatus): ChipState => (s === "connected" ? "connected" : s === "attention" ? "needs_attention" : "available");

export const STATUS_ORDER: DisplayStatus[] = ["connected", "attention", "not_connected"];

export function statusOf(chip: ChipState): DisplayStatus {
  switch (chip) {
    case "connected": case "sandbox": return "connected";   // a sandbox connection is a real connection; the row says "Sandbox" next to the word
    case "needs_attention": case "error": return "attention";
    default: return "not_connected";
  }
}

/** Connect only when the code exists and the platform lets it be connected right now; anything else is a request. */
export function actionOf(r: Pick<ConnectorRowView, "chip" | "registered">): RowAction {
  const s = statusOf(r.chip);
  if (s === "connected") return "manage";
  if (s === "attention") return "reconnect";
  return r.registered && (r.chip === "available" || r.chip === "disconnected") ? "connect" : "request";
}

/**
 * NOT YET IMPLEMENTED (owner decision, 1 Dec 2026: "build all connectors, add Swiggy and EazyDiner"). These two are catalogue entries only:
 * there is no connector code behind them (no ConnectorDef, no sync, no OAuth). They are listed so the owner sees them, shown as "Not connected"
 * with a "Request access" action, and must be built later under src/lib/connectors/. When a ConnectorDef with the same id is registered and the
 * database catalogue lists it, the real row replaces the entry here (see loadList).
 */
export const PLANNED_CONNECTORS: { id: string; name: string; category: string; verticals: string[] }[] = [
  { id: "swiggy", name: "Swiggy", category: "dining", verticals: ["hospitality"] },
  { id: "eazydiner", name: "EazyDiner", category: "dining", verticals: ["hospitality"] },
];

export function plannedRows(vertical: string, known: ReadonlySet<string>): ConnectorRowView[] {
  return PLANNED_CONNECTORS.filter((p) => p.verticals.includes(vertical) && !known.has(p.id)).map((p): ConnectorRowView => ({
    id: p.id, name: p.name, category: p.category, chip: "not_available", blockKey: "not_shipped", mode: null, connectionId: null, lastSyncAt: null, lastError: null, registered: false,
  }));
}

export interface Summary { total: number; connected: number; attention: number; not_connected: number }
export function summarize(rows: Pick<ConnectorRowView, "chip">[]): Summary {
  const s: Summary = { total: rows.length, connected: 0, attention: 0, not_connected: 0 };
  for (const r of rows) s[statusOf(r.chip)] += 1;
  return s;
}

export interface Filter { q: string; status: DisplayStatus | ""; category: string }
export function filterRows<T extends { name: string; category: string; status: DisplayStatus }>(rows: T[], f: Filter): T[] {
  const q = f.q.trim().toLowerCase();
  return rows.filter((r) => (!q || r.name.toLowerCase().includes(q)) && (!f.status || r.status === f.status) && (!f.category || r.category === f.category));
}

/** Groups keep first-seen order (the caller sorts by status first, so groups with attention come first). */
export function groupByCategory<T extends { category: string }>(rows: T[]): { category: string; rows: T[] }[] {
  const out: { category: string; rows: T[] }[] = [];
  for (const r of rows) { const g = out.find((x) => x.category === r.category); if (g) g.rows.push(r); else out.push({ category: r.category, rows: [r] }); }
  return out;
}

export const initials = (name: string): string => name.split(/[\s.-]+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
