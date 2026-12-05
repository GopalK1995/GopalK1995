import { pageCtx } from "@/lib/data/context";
import { pipelineTotals } from "@/lib/data/metrics";
import { can, ROLE_LABEL } from "@/lib/auth/roles";
import { dayKey } from "@/lib/format";
import { getFormatters } from "@/i18n/formatters";
import { PageHeader } from "@/components/ui/misc";
import { FilterBar } from "@/components/ui/filter-bar";
import Link from "next/link";
import { NextAction } from "../analytics/_components/home-sections";
import { Board, type BoardStage, type DealCard } from "./_components/board";
import { NewDeal } from "./_components/new-deal";
import { liveStages, pickPipeline } from "@/lib/metadata/pipelines";
import { loadPipelines } from "@/lib/metadata/pipelines-load";
import { DAY } from "../leads/_lib/sales";
import { vocabFor } from "@/lib/vertical";
import { PartialState } from "@/components/ui/states";
import { getLocale, pageTitle } from "@/i18n/server";
import { fill, pipelineLabels } from "./_lib/labels";
import { DEFAULT_STAGE_MAX_DAYS } from "./_lib/stage-age";
import { fmtIstMonth } from "@/lib/datetime";

export const generateMetadata = pageTitle("pipeline");
type SP = { owner?: string; district?: string; close?: string; value?: string; pipeline?: string };

export default async function PipelinePage({ searchParams }: { searchParams: Promise<SP> }) {
  const ctx = await pageCtx();
  const { ds, now, role, scope, masked, support, active } = ctx;
  const v = vocabFor(active.tenant), pl = v.pl;
  const BANDS = pl.bands.map(([value, label, lo, hi]) => ({ value, label, test: (x: number) => x >= lo && x < hi }));
  const sp = await searchParams;
  // The board shows ONE pipeline: the requested one when it exists and is live, else the workspace default. Stages are its own.
  const pipelines = await loadPipelines(ctx, "deal");
  const pipe = pickPipeline(pipelines, sp.pipeline);
  const defaultKey = pipelines.find((p) => p.isDefault)?.key ?? pipe?.key;
  const stages = pipe ? liveStages(pipe) : [];
  const stageMeta = new Map(stages.map((x) => [x.key, x]));
  const boardStages: BoardStage[] = stages.map((x) => ({ key: x.key, label: x.name.en, probability: x.probability, outcome: x.outcome }));
  const { inrCompact, number: num, dateShort: fmtDate } = await getFormatters();
  const labels = pipelineLabels(await getLocale(), { deal: v.n.deal.one, deals: v.n.deal.many });
  // Deals are the page: a failure there goes to error.tsx. Names are secondary: a failed source degrades to a partial state.
  const [dealsR, accountsR, leadsR, teamR] = await Promise.allSettled([ds.deals(), ds.accounts(), ds.leads(), ds.team()]);
  if (dealsR.status === "rejected") throw dealsR.reason;
  const allDeals = dealsR.value, accounts = accountsR.status === "fulfilled" ? accountsR.value : [], leads = leadsR.status === "fulfilled" ? leadsR.value : [], team = teamR.status === "fulfilled" ? teamR.value : [];
  const sources = [
    { label: labels.partialDeals, status: "ok" as const },
    { label: labels.partialAccounts, status: accountsR.status === "fulfilled" ? ("ok" as const) : ("failed" as const) },
    { label: labels.partialOwners, status: teamR.status === "fulfilled" ? ("ok" as const) : ("failed" as const) },
  ];
  const failed = sources.filter((x) => x.status === "failed").length;
  const deals = scope.deals(allDeals).filter((d) => (d.pipeline ?? defaultKey) === pipe?.key);
  const nowMs = new Date(now).getTime();
  const acc = new Map(accounts.map((a) => [a.id, a]));

  const filtered = deals.filter((d) => {
    if (sp.owner && d.ownerId !== sp.owner) return false;
    if (sp.district && acc.get(d.accountId)?.district !== sp.district) return false;
    if (sp.close && (d.wonAt ?? d.expectedClose).slice(0, 7) !== sp.close) return false;
    const band = BANDS.find((b) => b.value === sp.value);
    if (band && !band.test(d.value)) return false;
    return true;
  });
  const cards: DealCard[] = filtered.map((d) => {
    const l = leads.find((x) => x.id === d.leadId);
    return {
      id: d.id, name: d.name, firm: acc.get(d.accountId)?.name ?? d.name, contact: masked || !l ? null : `${l.name}, ${l.title}`, leadId: d.leadId,
      value: d.value, seats: d.seats, plan: d.plan, stayLine: d.stay ? `${d.seats} ${d.seats === 1 ? "night" : "nights"} · ${d.stay.rooms} ${d.stay.rooms === 1 ? "room" : "rooms"} · in ${fmtDate(d.stay.checkIn + "T06:00:00Z")}` : undefined, owner: team.find((t) => t.id === d.ownerId)?.name ?? "Unassigned",
      version: (d as { version?: number }).version, slaDays: stageMeta.get(d.stage)?.slaHours ? Math.max(1, Math.ceil((stageMeta.get(d.stage)?.slaHours ?? 0) / 24)) : DEFAULT_STAGE_MAX_DAYS,
      days: Math.max(0, Math.floor((nowMs - new Date(d.stageEnteredAt).getTime()) / DAY)),
      next: l?.nextActionAt ?? null, nextOverdue: !!l?.nextActionAt && l.nextActionAt < now,
      stage: d.stage, close: d.wonAt ?? d.expectedClose, prob: (stageMeta.get(d.stage)?.probability ?? d.probability * 100) / 100, lostReason: d.lostReason,
    };
  }).sort((a, b) => b.value - a.value);

  // Totals know two terminal keys; map by the stage's outcome so a pipeline with differently named terminal stages sums correctly.
  const t = pipelineTotals(filtered.map((d) => { const m = stageMeta.get(d.stage); return m ? { ...d, probability: m.probability / 100, stage: m.outcome === "open" ? d.stage : m.outcome } : d; }), now);
  const months = [...new Set(deals.map((d) => (d.wonAt ?? d.expectedClose).slice(0, 7)).filter(Boolean))].sort();
  const monthLabel = (m: string) => fmtIstMonth(`${m}-15T00:00:00Z`);
  const districts = [...new Set(deals.map((d) => acc.get(d.accountId)?.district).filter(Boolean) as string[])].sort();
  const owners = team.filter((m) => deals.some((d) => d.ownerId === m.id));
  const filters = [
    ...(role === "sales_rep" ? [] : [{ key: "owner", label: "Owner", options: owners.map((o) => ({ value: o.id, label: o.name })) }]),
    { key: "district", label: pl.district, options: districts.map((d) => ({ value: d, label: d })) },
    { key: "close", label: pl.close, options: months.map((m) => ({ value: m, label: monthLabel(m) })) },
    { key: "value", label: "Value", options: BANDS.map(({ value, label }) => ({ value, label })) },
  ];
  const canMove = can("moveDeals", { role, support });
  const moveReason = canMove ? null : support ? labels.deniedSupport : fill(labels.deniedPage);

  // Action-first (axiom revamp): the open deal most behind (overdue next step, then longest past its stage SLA).
  const isOpen = (c: DealCard) => stageMeta.get(c.stage)?.outcome === "open";
  const behind = cards.filter((c) => isOpen(c) && (c.nextOverdue || c.days > c.slaDays!)).sort((a, b) => Number(b.nextOverdue) - Number(a.nextOverdue) || (b.days - b.slaDays!) - (a.days - a.slaDays!))[0];
  const nextCard = behind && !masked && canMove ? <NextAction kicker="Do this next" title={`Move ${behind.firm} forward`} body={`${behind.nextOverdue ? "Next step is overdue. " : ""}${behind.days} days in ${stageMeta.get(behind.stage)?.name.en ?? behind.stage}, ${behind.days > behind.slaDays! ? `${behind.days - behind.slaDays!} past the ${behind.slaDays!}-day target. ` : ""}Open the lead to log the next step or drag the card to the next stage.`} cta="Open lead" href={behind.leadId ? `/leads/${behind.leadId}` : "/leads"} /> : null;
  const stat = (k: string, v: string) => <div className="rounded-card border border-line bg-surface px-4 py-3"><div className="text-[12px] text-ink-3">{k}</div><div className="num-mono mt-0.5 text-[20px] font-semibold text-ink">{v}</div></div>;

  return (
    <>
      <PageHeader eyebrow={role === "sales_rep" ? pl.eyebrowRep : canMove ? pl.eyebrowAll : pl.eyebrowRO(v.role[role], masked)}
        title={pl.title}
        sub={pl.sub(num(t.openCount), inrCompact(t.openValue), inrCompact(t.weighted), inrCompact(t.wonMonthValue), t.wonMonthCount)} />
      {nextCard && <div className="mb-4">{nextCard}</div>}
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stat("Open deals", num(t.openCount))}{stat("Open value", inrCompact(t.openValue))}{stat("Weighted forecast", inrCompact(t.weighted))}{stat(`Won this month (${t.wonMonthCount})`, inrCompact(t.wonMonthValue))}
      </div>
      {pipelines.filter((p) => !p.archived).length > 1 && (
        <nav aria-label="Pipelines" className="mb-3 flex flex-wrap gap-1.5" data-testid="pipeline-switcher">
          {pipelines.filter((p) => !p.archived).map((p) => {
            const q = new URLSearchParams(Object.entries(sp).filter(([k, x]) => k !== "pipeline" && typeof x === "string") as [string, string][]);
            if (!p.isDefault) q.set("pipeline", p.key);
            const on = p.key === pipe?.key;
            return <Link key={p.key} href={`/pipeline${q.size ? `?${q}` : ""}`} aria-current={on ? "page" : undefined} className={`inline-flex h-8 items-center rounded-full border px-3 text-[13px] font-medium ${on ? "border-navy-900 bg-navy-900 text-navy-ink" : "border-line-strong bg-surface text-ink-2 hover:text-ink"}`}>{p.name.en}</Link>;
          })}
        </nav>
      )}
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <FilterBar filters={filters} />
        {canMove && <NewDeal noun={v.n.deal.one} pipeline={pipe?.key ?? null} />}
      </div>
      {failed > 0 && <PartialState className="mb-4" done={sources.length - failed} total={sources.length} items={sources} noun={labels.partialNoun} />}
      {!canMove && <p role="note" className="mb-3 text-[13px] text-ink-2" data-testid="pipeline-readonly">{moveReason}</p>}
      <Board key={JSON.stringify(sp)} deals={cards} stages={boardStages} showEmpty={pipe?.isDefault !== false} canMove={canMove} canMoveReason={moveReason} masked={masked} today={dayKey(now)} labels={labels} />
      {canMove && <p className="mt-3 hidden text-[12px] text-ink-3 md:block">{pl.hint}</p>}
    </>
  );
}
