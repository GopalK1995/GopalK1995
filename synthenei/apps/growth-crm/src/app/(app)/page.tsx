// Home (T054). One organising idea: the month as a ruler, pipeline flow against target, decision zone first.
// Real sessions read their own workspace only; demo sessions read the labelled sample dataset. A reading that cannot be
// computed shows "No data", never 0. Viewers get the same page with names and record links removed.
import { Callout } from "@/components/ui/callout";
import { withoutTestAccounts } from "@/lib/members/test-accounts";
import { TeamChart } from "./analytics/_components/team-chart";
import Link from "next/link";
import { Suspense } from "react";
import { getT, pageTitle } from "@/i18n/server";
import { loadPrincipal } from "@/lib/authz/load";
import { can } from "@/lib/authz";
import { pageCtx } from "@/lib/data/context";
import { channelMix, isDemo } from "@/lib/data/metrics";
import type { Account, Campaign, CampaignDay, Deal, Lead, Task, TeamMember } from "@/lib/data/types";
import { tileLabelFor } from "@/lib/config/tile-labels";
import { getFormatters } from "@/i18n/formatters";
import { cap, verticalOf, vocabFor } from "@/lib/vertical";
import { loadList } from "./integrations/_lib/view";
import { PvoFallback, PvoSection } from "./_components/home-pvo";
import { buildChecklist, pending, TARGET_HREF, type Step } from "./_lib/first-run";
import { FirstRunChecklist, type ChecklistCopy } from "./_components/first-run-checklist";
import { PageHeader } from "@/components/ui/misc";
import { StatusChip } from "@/components/ui/badge";
import { KpiLedger } from "@/components/ui/kpi";
import { PartialState, EmptyState } from "@/components/ui/states";
import { ErrorState } from "@/components/ui/states";
import { DecisionZone, NextAction, StageFlow } from "./analytics/_components/home-sections";
import { CostChart, FunnelChart, MixChart, PerDayChart, RulerChart } from "./analytics/_components/home-charts";
import { leadsInWindow } from "@/lib/data/lead-window";
import { parseRange, relabelWindow } from "@/lib/date-range";
import { DateRangeControl } from "@/components/ui/date-range";
import { loadPipelineAgg } from "./analytics/_lib/aggregates";
import { costPerConverted, decisions, leadFunnel, leadsPerDay, monthRuler, stageFlow, teamVsTarget, tiles, topAccounts, type StageMap } from "./analytics/_lib/home";
import { accessFor } from "@/lib/auth/roles";
import { cn } from "@/lib/utils";
import { inrCompact } from "@/lib/format";

export const generateMetadata = pageTitle("home");
export const dynamic = "force-dynamic";

const section = "";
const card = "rounded-card border border-line bg-surface p-5";
const h2 = "text-[17px] font-semibold tracking-[-0.015em] text-ink";
const sub = "mt-0.5 text-[12px] leading-4 text-ink-3";

export default async function Home({ searchParams }: { searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = (await searchParams) ?? {};
  const [t, ctx, principal, f] = await Promise.all([getT("dashboard"), pageCtx(), loadPrincipal(), getFormatters()]);
  const { inr, number: num, dateShort: fmtDate, weekday: fmtWeekday } = f;
  const { ds, now, masked, active, cfg, scope, session } = ctx;
  const failed: string[] = [];
  const optional = async <X,>(source: string, fn: () => Promise<X>, fallback: X): Promise<X> => { try { return await fn(); } catch { failed.push(source); return fallback; } };

  let leads: Lead[], deals: Deal[];
  try { [leads, deals] = await Promise.all([ds.leads(), ds.deals()]); } catch {
    return <><PageHeader title={t("title")} sub={t("sub")} /><ErrorState source={`${active.ws.name}: leads and deals`} message={t("errorMessage")} /></>;
  }
  const [tasks, campaigns, days, team, accounts, pipelineAgg] = await Promise.all([
    optional<Task[]>("Tasks", () => ds.tasks(), []), optional<Campaign[]>("Campaigns", () => ds.campaigns(), []),
    optional<CampaignDay[]>("Campaign metrics", () => ds.campaignDays(), []), optional<TeamMember[]>("Team and targets", () => ds.team(), []),
    optional<Account[]>("Accounts", () => ds.accounts(), []),
    loadPipelineAgg(ds, ctx.role), // aggregate view (AUD-150); null falls back to counting the deals above
  ]);
  const canAnalytics = can(principal, "analytics.read");
  const leadCount = leads.length; // before role scoping: "has this workspace any leads at all"
  leads = scope.leads(leads); deals = scope.deals(deals);
  const myTasks = scope.tasks(tasks);
  const stages = cfg.stages.deal as StageMap, leadStages = cfg.stages.lead as StageMap;
  const converted = (l: Lead) => leadStages[l.stage]?.outcome === "won" || isDemo(l);
  const slaHours = cfg.data.slaHours;
  const reps = team.filter((m) => m.role === "sales_rep").filter((m) => ctx.role !== "sales_rep" || m.id === session.uid);
  const fromTeam = reps.reduce((a, m) => a + (m.monthlyTarget > 0 ? m.monthlyTarget : 0), 0);
  const target = fromTeam > 0 ? fromTeam : cfg.data.targetPerRepMonthly && reps.length ? cfg.data.targetPerRepMonthly * reps.length : null;

  const ruler = monthRuler(deals, stages, now, target);
  const flow = stageFlow(deals, stages, now, pipelineAgg);
  const todo = decisions({ leads, deals, tasks: myTasks, stages, now, slaHours });
  const rooms = vocabFor(active.tenant).rooms || null;
  const ids = cfg.dashboard.kpiTiles;
  const range = parseRange(sp.range, now); // AUD-165: one window for the lead tiles, funnel, mix and paid vs organic (same control as Campaigns and Analytics)
  // Tile names come from tileLabelFor (shared with Settings > Dashboard). The "won" tile follows the range: "Won this month" only on the month range.
  const wonLabel = range.key === "mtd" ? "Won this month" : range.key === "fy" ? `Won, ${range.short}` : `Won, last ${range.days} days`;
  const tileLabel = (id: string) => id === "won" ? wonLabel : relabelWindow(tileLabelFor(id, active.tenant), range);
  const ledger = tiles(ids, { leads, deals, days, stages, now, slaHours, converted, rooms, rangeDays: range.days, wonByRange: range.key !== "mtd", agg: pipelineAgg }).map((x) => ({ ...x, label: tileLabel(x.id), deltaLabel: t("vsPrev") }));

  const month = f.monthYear(ruler.month + "-01T12:00:00Z");
  const tableLabels = { chart: t("chart"), table: t("table"), toggle: t("showAs"), noData: t("noData") };
  const canSettings = can(principal, "settings.read");
  // First-run checklist (AUD-133): real workspaces only, people who can act on at least one step, driven by what the database says.
  let checklist: Step[] = [];
  if (!session.demo && !masked && !active.support) {
    const canImport = can(principal, "leads.import"), canInt = can(principal, "integrations.read");
    let connected: boolean | null = null;
    if (canInt) { const res = await loadList(active.ws.uuid, verticalOf(active.tenant)).catch(() => null); if (res && res.status === "ok") connected = res.rows.some((r) => r.chip === "connected"); }
    const memberCount = failed.includes("Team and targets") ? null : withoutTestAccounts(team.map((m) => ({ ...m, userId: m.id })), session.uid).length; // QA personas are not teammates
    const steps = buildChecklist({ hasTarget: target !== null, leadCount, connected, memberCount, can: { settings: canSettings, importData: canImport, integrations: canInt } });
    if (pending(steps) > 0) checklist = steps;
  }
  const checklistCopy: ChecklistCopy = {
    title: t("frTitle"), sub: t("frSub"), dismiss: t("frDismiss"), show: t("frShow"), done: t("frDone"), todo: t("frTodo"), open: t("open"), progress: "{done} of {total} done.",
    steps: {
      target: { title: t("frTargetTitle"), body: t("frTargetBody"), cta: t("frTargetCta") }, import: { title: t("frImportTitle"), body: t("frImportBody"), cta: t("frImportCta") },
      connect: { title: t("frConnectTitle"), body: t("frConnectBody"), cta: t("frConnectCta") }, invite: { title: t("frInviteTitle"), body: t("frInviteBody"), cta: t("frInviteCta") },
    },
    hint: t("frPaceBody"), hintLabel: t("frPaceTitle"), collapse: t("frCollapse"), expand: t("frExpand"),
  };
  const paceWaiting = ruler.target === null && ruler.won === 0;
  const l90 = leadsInWindow(leads, now, { days: range.days }); // all leads in the range, IST days (AUD-091)
  const chartIds = cfg.dashboard.charts;
  const funnelSteps = leadFunnel(l90, leadStages, t("funnelFirst"));
  const mix = channelMix(l90, 4, cfg.taxonomies.channelFamily);
  const cpc = costPerConverted(campaigns, days, leads, converted);
  const accNames = new Map(accounts.map((a) => [a.id, a.name]));
  const firm = vocabFor(active.tenant).n.firm; // workspace wording: "Venue" / "Law firm", never a hardcoded noun
  const accOne = cap(firm.one), accMany = firm.many;
  const accRows = topAccounts(deals, stages, accNames).map((r, i) => ({ ...r, name: masked ? t("account", { account: accOne, n: i + 1 }) : r.name || t("accountUnnamed", { account: accOne.toLowerCase() }) }));
  const teamBase = teamVsTarget(team, deals, stages, now);
  const nameCount = new Map<string, number>();
  teamBase.forEach((r) => nameCount.set(r.name, (nameCount.get(r.name) ?? 0) + 1));
  // Two reps with the same name are told apart by the start of their email address.
  const teamRows = teamBase.map((r, i) => ({ ...r, name: masked ? t("rep", { n: i + 1 }) : (nameCount.get(r.name) ?? 0) > 1 && r.email ? `${r.name} (${r.email.split("@")[0]})` : r.name }));
  const noTeamTargets = teamRows.length > 0 && teamRows.every((r) => r.target === null);
  // Chart cells: cards with data first (an odd one out spans the row), empty cards collapse to slim one-line rows at the end.
  const hasData: Record<string, boolean> = { perDay: true, mix: mix.length > 0, funnel: !!funnelSteps[0].n, cpd: cpc.length > 0, accounts: accRows.length > 0, team: teamRows.length > 0 };
  const slimIds = new Set(chartIds.filter((id) => !hasData[id]));
  const full = chartIds.filter((id) => !slimIds.has(id));
  const half = full.filter((id) => id !== "perDay");
  const chartCells = [...full, ...chartIds.filter((id) => slimIds.has(id))].map((id) => ({ id, slim: slimIds.has(id), span: id === "perDay" || (half.length % 2 === 1 && id === half[half.length - 1]) ? 12 : 6 }));

  return (
    <>
      <PageHeader eyebrow={t("eyebrow", { weekday: fmtWeekday(now), date: fmtDate(now) })} title={t("title")} sub={t("sub")} />
      <div className="grid gap-5">
        {session.demo && <Callout tone="note" icon={false}><span className="flex flex-wrap items-center gap-3"><StatusChip status="sample" /><span>{t("sampleBand")}</span></span></Callout>}
        {failed.length > 0 && <PartialState done={Math.max(0, 5 - failed.length)} total={5} noun={t("partialNoun")} items={failed.map((f) => ({ label: f, status: "failed" as const, detail: t("partialFailed") }))} />}

        {(() => {
          const open = checklist.find((x) => !x.done);
          if (open) { const c = checklistCopy.steps[open.id]; return <NextAction kicker="Do this next" step={checklistCopy.progress.replace("{done}", String(checklist.filter((x) => x.done).length)).replace("{total}", String(checklist.length)).replace(/\.$/, "")} title={c.title} body={c.body} cta={c.cta} href={open.href} />; }
          const top = todo.find((d) => !masked && accessFor(ctx.role, d.href.split("?")[0]) !== null);
          if (top) return <NextAction kicker="Do this next" title={t(`d_${top.id}`, { count: top.count, hours: slaHours, value: inrCompact(top.value ?? 0) })} cta={t(`a_${top.id}`)} href={top.href} />;
          return null;
        })()}

        {checklist.length > 0 && <FirstRunChecklist ws={active.ws.uuid} steps={checklist} copy={checklistCopy} />}

        <DecisionZone t={t} ruler={ruler} items={todo} slaHours={slaHours} links={!masked} canOpen={(href) => accessFor(ctx.role, href.split("?")[0]) !== null} settingsHref={canSettings ? TARGET_HREF : null} />

        <DateRangeControl range={range} basePath="/" params={sp} />

        <KpiLedger label={t("tilesAria")} noData={t("noData")} tiles={ledger} />

        <section aria-labelledby="ruler-title" className="grid gap-5 lg:grid-cols-12">
          <div className={cn("min-w-0 lg:col-span-8", card)}>
            <h2 id="ruler-title" className={h2}>{t("rulerTitle", { month })}</h2>
            <p className={sub}>{t("rulerSub")}</p>
            {paceWaiting ? (
              <EmptyState variant="inline" icon={false} data-testid="pace-waiting" className="mt-3" title={t("paceWaitTitle")} body={t("paceWaitBody")}
                action={canSettings ? <Link href={TARGET_HREF} className="inline-flex min-h-8 items-center text-[13px] font-medium text-accent hover:underline">{t("frTargetCta")}</Link> : undefined} />
            ) : <div className="mt-3">
              <RulerChart points={ruler.points} today={ruler.today} tableLabels={tableLabels} caption={t("rulerCaption")} dayHeader={t("colDay")}
                aria={t("rulerAria", { month, won: inr(ruler.won), forecast: inr(ruler.forecastEnd), target: ruler.target === null ? t("noData") : inr(ruler.target) })}
                labels={{ actual: t("seriesWon"), pace: t("seriesPace"), forecast: t("seriesForecast"), today: t("today"), noData: t("noData"), day: t("day") }} />
            </div>}
          </div>
          <div className={cn("min-w-0 lg:col-span-4", card)}>
            <h2 className={h2}>{t("flowTitle")}</h2>
            <p className={sub}>{t("flowSub")}</p>
            <div className="mt-3"><StageFlow t={t} stages={flow} /></div>
          </div>
        </section>

        {canAnalytics && <Suspense fallback={<PvoFallback />}><PvoSection t={t} campaigns={campaigns} days={days} leads={leads} now={now} range={range} tableLabels={tableLabels} fallbackSource={t("pvoSource")} /></Suspense>}

        {chartIds.length > 0 && (
          <section aria-labelledby="charts-title" className={section}>
            <h2 id="charts-title" className="sr-only">{t("chartsTitle")}</h2>
            <div className="grid items-stretch gap-5 lg:grid-cols-12">
              {chartCells.map(({ id, slim, span }) => {
                const head = (title: string, s: string) => <><h3 className={h2}>{title}</h3><p className={sub}>{s}</p></>;
                const accTitle = t("accountsTitle", { accounts: accMany }), teamTitleTxt = t("teamTitle");
                const emptyMsg: Record<string, [string, string]> = {
                  mix: [t("mixTitle"), t("noData")], funnel: [t("funnelTitle"), t("noData")], cpd: [t("cpdTitle"), t("cpdEmpty")],
                  accounts: [accTitle, t("accountsEmpty")], team: [teamTitleTxt, t("teamEmpty")],
                };
                // A card with nothing to show collapses to one line (UX2-07c) instead of holding an empty box.
                if (slim) return (
                  <div key={id} data-chart={id} data-slim className={cn("min-w-0 lg:col-span-12 px-5 py-3", card, "p-0 px-5 py-3")}>
                    <p className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-[13px] text-ink-3"><span className="font-semibold text-ink">{emptyMsg[id][0]}</span><span>{emptyMsg[id][1]}</span></p>
                  </div>
                );
                return (
                  <div key={id} data-chart={id} className={cn("flex min-w-0 flex-col", card, span === 12 ? "lg:col-span-12" : "lg:col-span-6")}>
                    {id === "perDay" && <>{head(t("perDayTitle"), t("perDaySub"))}<div className="mt-3"><PerDayChart data={leadsPerDay(leads, now, 60)} aria={t("perDayAria")} caption={t("perDayTitle")} labels={{ bar: t("perDayBar"), avg: t("perDayAvg") }} dateHeader={t("colDate")} tableLabels={tableLabels} /></div></>}
                    {id === "mix" && <>{head(t("mixTitle"), t("mixSub", { window: range.label }))}<div className="mt-3 flex-1"><MixChart data={mix} aria={t("mixAria")} caption={t("mixTitle")} center={{ value: num(l90.length), label: t("mixCenter") }} header={t("mixTitle")} countHeader={t("colCount")} tableLabels={tableLabels} /></div></>}
                    {id === "funnel" && <>{head(t("funnelTitle"), t("funnelSub", { window: range.label }))}<div className="mt-3 flex-1"><FunnelChart steps={funnelSteps} caption={t("funnelCaption")} headers={{ step: t("colStep"), count: t("colCount"), rate: t("colStepRate"), vsPrev: t("funnelVsPrev") }} tableLabels={tableLabels} /></div></>}
                    {id === "cpd" && <>{head(t("cpdTitle"), t("cpdSub"))}<div className="mt-3 flex-1"><CostChart data={cpc} aria={t("cpdAria")} caption={t("cpdTitle")} headers={{ campaign: t("colCampaign"), cost: t("colCost") }} valueLabel={t("cpdValue")} tableLabels={tableLabels} /></div></>}
                    {id === "accounts" && <>{head(accTitle, t("accountsSub", { account: accOne.toLowerCase() }))}<div className="mt-3 flex-1">
                      <table className="w-full border-collapse text-[12px]"><caption className="sr-only">{accTitle}</caption>
                        <thead><tr className="border-b border-line text-ink-3"><th scope="col" className="h-8 text-start font-medium">{t("colAccount", { account: accOne })}</th><th scope="col" className="h-8 text-end font-medium">{t("colDeals")}</th><th scope="col" className="h-8 text-end font-medium">{t("colOpen")}</th></tr></thead>
                        <tbody>{accRows.map((r) => <tr key={r.id} className="h-9 border-b border-line last:border-0"><th scope="row" className="text-start font-normal text-ink">{r.name}</th><td className="num-mono text-end">{r.deals}</td><td className="num-mono text-end">{inr(r.value)}</td></tr>)}</tbody></table>
                    </div></>}
                    {id === "team" && <>{head(teamTitleTxt, t("teamSub"))}<div className="mt-3 flex-1">{noTeamTargets ? (
                      <div data-testid="team-no-targets">
                        <p className="text-[13px] text-ink-2">{t("teamNoTargets")}{canSettings && <> <Link href={TARGET_HREF} className="font-medium text-accent hover:underline">{t("teamSetTargets")}</Link></>}</p>
                        <ul className="mt-2 divide-y divide-line border-y border-line text-[12px]">{teamRows.map((r) => <li key={r.id} className="flex h-9 items-center justify-between gap-3"><span className="min-w-0 truncate text-ink">{r.name}</span><span className="num-mono text-ink-2">{inr(r.won)}</span></li>)}</ul>
                      </div>
                    ) : <TeamChart rows={teamRows} pace={ruler.today / ruler.days} caption={teamTitleTxt} tableLabels={tableLabels} headers={{ rep: t("colRep"), won: t("colWon"), target: t("colTarget"), attain: t("colAttain") }} />}</div></>}
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </>
  );
}
