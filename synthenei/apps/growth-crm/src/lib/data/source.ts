// Data access layer. Screens depend ONLY on the DataSource interface, never on the mock module directly,
// so a Supabase-backed source can replace the synthetic one without touching pages.
import { account as mapAccount, campaign as mapCampaign, campaignDay as mapCampaignDay, deal as mapDeal, lead as mapLead, pipelineKeys, stageKeys, task as mapTask } from "./supabase/mappers";
import type {
  Account, Activity, AuditEntry, Campaign, CampaignDay, ConsentEntry, Conversation, Deal, Ga4Day, Ga4Page,
  Integration, Lead, PrivacyRequest, SyncRun, Task, TeamMember,
} from "./types";
import { datasetFor } from "./mock/generate-index";
import type { AiSettings, Dataset, Holiday } from "./types";
import { cache } from "react";

import { AI_OFF, STILL_NOT_WIRED, createWiredReads, type WiredReads } from "./supabase/reads";
const TN_HOLIDAYS: Holiday[] = [
  { date: "2026-10-20", name: "Ayudha Pooja" }, { date: "2026-10-21", name: "Vijayadasami" }, { date: "2026-11-08", name: "Deepavali" },
  { date: "2026-12-25", name: "Christmas" }, { date: "2027-01-14", name: "Pongal" }, { date: "2027-01-15", name: "Thiruvalluvar Day" }, { date: "2027-01-16", name: "Uzhavar Thirunal" },
];
import type { Workspace } from "../tenancy";
import { createSupabaseServerClient } from "../supabase/server";
import { loadEnv } from "../env";

export interface DataSource {
  readonly kind: "mock" | "supabase";
  readonly workspaceId: string;
  /** Entities this source cannot read yet (real sessions show "Not connected yet" instead of data). */
  readonly notWired?: string[];
  now(): string;
  team(): Promise<TeamMember[]>;
  accounts(): Promise<Account[]>;
  account(id: string): Promise<Account | null>;
  leads(): Promise<Lead[]>;
  lead(id: string): Promise<Lead | null>;
  activities(leadId?: string): Promise<Activity[]>;
  deals(): Promise<Deal[]>;
  campaigns(): Promise<Campaign[]>;
  campaign(id: string): Promise<Campaign | null>;
  campaignDays(campaignId?: string): Promise<CampaignDay[]>;
  ga4(): Promise<{ days: Ga4Day[]; pages: Ga4Page[] }>;
  tasks(): Promise<Task[]>;
  conversations(): Promise<Conversation[]>;
  integrations(): Promise<Integration[]>;
  integration(id: string): Promise<Integration | null>;
  consent(): Promise<ConsentEntry[]>;
  privacyRequests(): Promise<PrivacyRequest[]>;
  audit(): Promise<AuditEntry[]>;
  syncRuns(): Promise<SyncRun[]>;
  /** Per-workspace AI feature switches (spec 9: all off by default; demo shows them as showcase). */
  aiSettings(): Promise<AiSettings>;
  /** Tenant holiday list entered by the Owner (not fetched). */
  holidays(): Promise<Holiday[]>;
  /** Raw aggregate view rows (supabase only; see the view mappers in metrics.ts). Mock sources compute from arrays instead. */
  readonly views?: WiredReads["views"];
}

export const mockSource = (d: Dataset, workspaceId: string): DataSource => ({
  kind: "mock",
  workspaceId,
  now: () => d.now,
  team: async () => d.team,
  accounts: async () => d.accounts,
  account: async (id) => d.accounts.find((a) => a.id === id) ?? null,
  leads: async () => d.leads,
  lead: async (id) => d.leads.find((l) => l.id === id) ?? null,
  activities: async (leadId) => (leadId ? d.activities.filter((a) => a.leadId === leadId) : d.activities),
  deals: async () => d.deals,
  campaigns: async () => d.campaigns,
  campaign: async (id) => d.campaigns.find((c) => c.id === id) ?? null,
  campaignDays: async (id) => (id ? d.campaignDays.filter((x) => x.campaignId === id) : d.campaignDays),
  ga4: async () => ({ days: d.ga4, pages: d.ga4Pages }),
  tasks: async () => d.tasks,
  conversations: async () => d.conversations,
  integrations: async () => d.integrations,
  integration: async (id) => d.integrations.find((i) => i.id === id) ?? null,
  consent: async () => d.consent,
  privacyRequests: async () => d.privacyRequests,
  audit: async () => d.audit,
  syncRuns: async () => d.syncRuns,
  // Demo tenant: rule-based scoring on; generative features shown as showcase (still "off" for real use).
  aiSettings: async () => AI_OFF,
  holidays: async () => TN_HOLIDAYS,
});

// Module-level React cache: one pipeline_stages / pipelines query per workspace per request, shared by every source instance
// (layout, page, leads() and deals()). Outside a React request scope cache() simply calls through.
const readLookup = async (table: string, wsUuid: string) => {
  const sb = await createSupabaseServerClient();
  if (!sb) throw new Error(`Supabase client unavailable (source: ${table})`);
  const { data, error } = await sb.from(table).select("*").eq("workspace_id", wsUuid).limit(5000);
  if (error) throw new Error(`Could not read ${table}: ${error.message}`);
  return (data ?? []).map((r) => Object.fromEntries(Object.entries(r as Record<string, unknown>).map(([k, v]) => [k.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase()), v])));
};
const stagesFor = cache(async (wsUuid: string) => stageKeys(await readLookup("pipeline_stages", wsUuid)));
const pipelinesForWs = cache(async (wsUuid: string) => pipelineKeys(await readLookup("pipelines", wsUuid)));

/**
 * Supabase source (opt-in with DATA_SOURCE=supabase plus NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY).
 * Leads, accounts, deals, tasks and campaigns read their tables directly; every other entity comes from ./supabase/reads.
 * Row mapping follows supabase/schema.sql (snake_case to camelCase).
 */
function supabaseSource(ws: Workspace, piiRead: boolean): DataSource {
  // Real sessions NEVER see synthetic rows. Errors (incl. RLS denials) throw to the page error state with the failing
  // source; empty tables render empty; entities not mapped yet return []/null and are listed in `notWired`.
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const read = async <T,>(table: string, map: (r: Record<string, unknown>) => T, cols = "*", liveOnly = false) => {
    const sb = await createSupabaseServerClient();
    if (!sb) throw new Error(`Supabase client unavailable (source: ${table})`);
    const base = sb.from(table).select(cols).eq("workspace_id", ws.uuid);
    // liveOnly: soft-deleted rows stay out, the same rule the aggregate views apply (AUD-150), so both paths count the same deals.
    const { data, error } = await (liveOnly ? base.is("deleted_at", null) : base).limit(5000);
    if (error) throw new Error(`Could not read ${table}: ${error.message}`);
    return ((data ?? []) as unknown as Record<string, unknown>[]).map(map);
  };
  // Detail pages: one indexed primary-key query instead of the whole table (AUD-105). A non-uuid id cannot exist, so no query.
  const readOne = async <T,>(table: string, id: string, map: (r: Record<string, unknown>) => T, cols = "*") => {
    if (!UUID.test(id)) return null;
    const sb = await createSupabaseServerClient();
    if (!sb) throw new Error(`Supabase client unavailable (source: ${table})`);
    const { data, error } = await sb.from(table).select(cols).eq("workspace_id", ws.uuid).eq("id", id).maybeSingle();
    if (error) throw new Error(`Could not read ${table}: ${error.message}`);
    return data ? map(data as unknown as Record<string, unknown>) : null;
  };
  const camel = (r: Record<string, unknown>) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase()), v])) as never;
  // Displayed columns only (the mappers read nothing else); wide jsonb columns (custom, external_*, objections) stay in the database.
  const COLS = {
    leads: "id,full_name,email,phone,role_title,account_id,city,status,owner_id,campaign_id,first_touch_channel,last_touch_channel,utm,score,score_factors,first_response_at,last_touch_at,next_step_at,consent_demo_followup,consent_whatsapp,consent_marketing,created_at,updated_at,version,stage_id",
    deals: "id,name,account_id,lead_id,owner_id,stage_id,pipeline_id,value_inr,seats,plan,expected_close_on,created_at,stage_entered_at,won_at,lost_reason,version",
    tasks: "id,lead_id,deal_id,title,kind,assignee_id,due_at,status,priority,created_at,completed_at,version",
    campaigns: "id,name,channel,status,objective,starts_on,ends_on,budget_inr,utm_campaign,owner_id",
    accounts: "id,name,city,district,address_line,court_focus,practice_areas,size_band,lawyers_count,website,customer_status,owner_id,sites,created_at,updated_at",
  };
  // Per-request memoisation (React cache): stage and pipeline lookups are shared by leads() and deals() within one render.
  const stages = () => stagesFor(ws.uuid);
  const pipelinesFor = pipelinesForWs;
  const leadMap = (k: Map<string, string>) => (r: Record<string, unknown>) => mapLead(camel(r), k, piiRead);
  const leads = async () => read<Lead>("leads", leadMap(await stages()), COLS.leads);
  const lead = async (id: string) => { const [k, row] = await Promise.all([stages(), readOne<Record<string, unknown>>("leads", id, (r) => r, COLS.leads)]); return row ? mapLead(camel(row), k, piiRead) : null; };
  const accounts = () => read<Account>("accounts", (r) => mapAccount(camel(r)), COLS.accounts);
  const account = (id: string) => readOne<Account>("accounts", id, (r) => mapAccount(camel(r)), COLS.accounts);
  const deals = async () => { const [k, p] = await Promise.all([stages(), pipelinesFor(ws.uuid)]); return read<Deal>("deals", (r) => mapDeal(camel(r), k, p), COLS.deals, true); };
  const tasks = () => read<Task>("tasks", (r) => mapTask(camel(r)), COLS.tasks);
  const campaigns = () => read<Campaign>("campaigns", (r) => mapCampaign(camel(r)), COLS.campaigns);
  const campaign = (id: string) => readOne<Campaign>("campaigns", id, (r) => mapCampaign(camel(r)), COLS.campaigns);
  const campaignDays = async (id?: string) => {
    if (!id) return read<CampaignDay>("campaign_daily_metrics", (r) => mapCampaignDay(camel(r)));
    const sb = await createSupabaseServerClient();
    if (!sb) throw new Error("Supabase client unavailable (source: campaign_daily_metrics)");
    if (!UUID.test(id)) return [];
    const { data, error } = await sb.from("campaign_daily_metrics").select("*").eq("workspace_id", ws.uuid).eq("campaign_id", id).limit(5000);
    if (error) throw new Error(`Could not read campaign_daily_metrics: ${error.message}`);
    return (data ?? []).map((r) => mapCampaignDay(camel(r as Record<string, unknown>)));
  };
  const w = createWiredReads(ws.uuid, undefined, { piiRead });
  return {
    kind: "supabase", workspaceId: ws.id,
    // Only entities without a table in migrations 0001-0015 remain: privacy requests (0020) and AI policies (0021).
    notWired: [...STILL_NOT_WIRED],
    now: () => new Date().toISOString(),
    team: w.team, leads, lead, accounts, account, deals, tasks, campaigns, campaign, campaignDays,
    activities: w.activities, ga4: w.ga4, conversations: w.conversations, integrations: w.integrations,
    integration: async (id) => (await w.integrations()).find((x) => x.id === id) ?? null,
    consent: w.consent, privacyRequests: w.privacyRequests, audit: w.audit, syncRuns: w.syncRuns,
    aiSettings: w.aiSettings, holidays: w.holidays, views: w.views,
  };
}

/** Every read is scoped to one workspace (RLS does the same server-side when Supabase is on). */
export function getDataSource(ws: Workspace, opts: { demo: boolean; /** caller holds pii.read; default false = masked */ piiRead?: boolean }): DataSource {
  const mock = mockSource(datasetFor(ws.dataset), ws.id);
  // Demo sessions ALWAYS read the mock and never touch a Supabase client.
  if (!opts.demo && loadEnv().dataSourceSupabase) return supabaseSource(ws, opts.piiRead === true);
  return mock;
}
