// Human labels for the configuration editors. Everything here follows the tenant's preset and wording, never a
// hard-coded industry word. Pure module: importable from client and server.
import { PRESETS } from "../vertical";
import { makeRewriter } from "./rewrite";
import { TILE_CATALOGUE, type PresetId, type TenantConfig } from "./types";

export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Charts, named as Home names them (messages/en/dashboard.json titles). */
export const CHART_NAMES: Record<string, string> = {
  perDay: "Leads per day", mix: "Channel mix", funnel: "Lead funnel", cpd: "Cost per converted lead by campaign",
  accounts: "Largest accounts in the pipeline", team: "Won this month against target",
};
/** Headline tiles only meaningful for a stay-based business. Extended tiles outside this list are generic. */
export const STAY_TILES = ["repeat", "direct", "occupancy", "adr"];
/** Is the metric meaningful for this preset? (Hotel metrics only exist for the hospitality set.) */
export const tileApplies = (id: string, preset: PresetId) => !STAY_TILES.includes(id) || preset === "hospitality";

/**
 * Rewriter Home applies to catalogue labels: neutral and restaurant sets carry the workspace nouns through the
 * older catalogue wording ("Lead to demo conversion" -> "Guest to visit conversion"); legal and hospitality keep it.
 */
export function wordingRewriter(cfg: Pick<TenantConfig, "preset" | "vocabulary">): ((s: string) => string) | null {
  if (PRESETS[cfg.preset].base !== "general") return null;
  return makeRewriter({ lead: { one: "lead", many: "leads" }, demo: { one: "demo", many: "demos" }, firm: { one: "account", many: "accounts" } }, cfg.vocabulary.n);
}
export const tileLabel = (id: string, rw: ((s: string) => string) | null) => { const l = TILE_CATALOGUE.find((x) => x.id === id)?.label ?? id; return rw ? rw(l) : l; };
export const chartLabel = (id: string, rw: ((s: string) => string) | null) => { const l = CHART_NAMES[id] ?? id; return rw ? rw(l) : l; };

/** Module name and one-line description, using the workspace's own words for accounts. */
export function moduleText(id: string, base: TenantConfig): [string, string] {
  const fixed: Record<string, [string, string]> = {
    inbox: ["Inbox", "WhatsApp and email conversations"], ai: ["Copilot", "Questions about your own numbers"], integrations: ["Integrations", "Connections to channels and tools"],
    audience: ["Audience", "Segments and who responds"], analytics: ["Web analytics", "Site traffic and attribution"], tasks: ["Tasks", "Follow-ups and reminders"],
    campaigns: ["Campaigns", "Spend, reach and cost per result"], "data-health": ["Data health", "Sync status and backups"],
  };
  if (id === "accounts") return [base.vocabulary.nav.accounts, `${cap(base.vocabulary.n.firm.many)} and repeat customers`];
  return fixed[id] ?? [id, ""];
}

/** What the category lists are called for this preset (headings and add-button labels). */
export function categoryTerms(base: Pick<TenantConfig, "preset" | "vocabulary">) {
  const n = base.vocabulary.n;
  const p = base.preset;
  const plans = p === "hospitality" ? { title: "Rooms and packages", item: "Room or package" } : p === "legal" ? { title: "Matter types", item: "Matter type" } : p === "restaurant" ? { title: "Booking types", item: "Booking type" } : { title: "Products or services", item: "Product or service" };
  const interests = p === "hospitality" ? { title: "Trip types", item: "Trip type" } : p === "legal" ? { title: "Practice areas", item: "Practice area" } : p === "restaurant" ? { title: "Event types", item: "Event type" } : { title: "Interests", item: "Interest" };
  return { plans, interests, planHint: `Offered on the ${n.deal.one} form`, interestHint: `Tag a ${n.lead.one} with what they are interested in` };
}
