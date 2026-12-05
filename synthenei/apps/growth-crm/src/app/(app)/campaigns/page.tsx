import Link from "next/link";
import { pageCtx } from "@/lib/data/context";
import { CHANNEL_LABEL } from "@/lib/data/metrics";
import { dayKey, ratio } from "@/lib/format";
import { getFormatters } from "@/i18n/formatters";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge, StatusChip } from "@/components/ui/badge";
import { Kpi } from "@/components/ui/kpi";
import { NextAction } from "../analytics/_components/home-sections";
import { PageHeader, SmallSample } from "@/components/ui/misc";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Stagger, StaggerItem } from "@/components/ui/motion";
import { ChannelMark } from "@/components/ui/domain";
import { HBar } from "@/components/charts/lazy";
import { ShareBars } from "@/components/charts/share-bars";
import { cn } from "@/lib/utils";
import { vocabFor } from "@/lib/vertical";
import type { CampaignStats } from "@/lib/data/metrics";
import { CHANNEL_CHIP, campaignChannels, allStats, kpiSeries, radarScores, meanScore as meanOf, shortName, sourceState } from "./_lib/marketing";
import { RadarPicker, type RadarCampaign } from "./_components/radar-compare";
import { SpendLeads } from "@/components/charts/spend-leads";
import { spendVsLeads } from "@/lib/chart-data-200";
import { ImportCsvDialog, NewCampaignDialog } from "./_components/dialogs";
import { ActionButton } from "./_components/action";
import { setCampaignStatus } from "./_actions";
import { loadCampaigns, loadDays } from "./_lib/load";
import { EmptyState } from "@/components/ui/states";
import { tc } from "./_lib/strings";
import { leadsInWindow } from "@/lib/data/lead-window";
import { pageTitle } from "@/i18n/server";
import { parseRange } from "@/lib/date-range";
import { DateRangeControl } from "@/components/ui/date-range";

export const generateMetadata = pageTitle("campaigns");
const STATUS_TONE = { live: "success", paused: "warn", ended: "neutral", draft: "neutral" } as const;
const STATUS_LABEL = { live: "Live", paused: "Paused", ended: "Ended", draft: "Draft" } as const;

export default async function Campaigns({ searchParams }: { searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = (await searchParams) ?? {};
  const ctx = await pageCtx();
  const { inr, inrCompact, number: num, numberCompact: numCompact, percent: pct, dateShort: fmtDate, dateTime: fmtDateTime } = await getFormatters();
  const money = inr;
  const { ds, now, active } = ctx;
  const v = vocabFor(active.tenant), m = v.mk, hosp = v.id === "hospitality";
  const CHANNELS = campaignChannels(hosp);
  const [campaigns, days, leads, deals, integrations, syncRuns, accounts, acts] = await Promise.all([
    loadCampaigns(ctx), loadDays(ctx), ds.leads(), ds.deals(), ds.integrations(), ds.syncRuns(), ds.accounts(), ds.activities(),
  ]);
  // Hospitality counts a booking (won deal) where legal counts a demo; the rest of the page reads s.demos unchanged.
  if (!ctx.session.demo && campaigns.length === 0) {
    return (
      <>
        <PageHeader eyebrow="Marketing" title="Campaigns" sub={m.sub} actions={<NewCampaignDialog districts={[...new Set([...accounts.map((a) => a.district), ...leads.map((l) => l.city)].filter(Boolean))].sort()} yyyymm={dayKey(now).slice(0, 7).replace("-", "")} />} />
        <EmptyState title="No campaigns yet" body={tc(v)("emptyCampaigns")} />
      </>
    );
  }
  const range = parseRange(sp.range, now); // AUD-165: one window for every number on this page (same control as Home and Analytics)
  const leads90 = leadsInWindow(leads, now, { days: range.days }); // shared IST window (AUD-091); the range's leads
  const rangeDays = days.filter((d) => d.date >= range.from && d.date <= range.to);
  const stats = allStats(campaigns, rangeDays, leads90, deals).map((s) => (hosp ? { ...s, demos: s.won, costPerDemo: ratio(s.spend, s.won), leadToDemo: ratio(s.won, s.leads) } : s));
  const src = sourceState(integrations, CHANNELS);
  const k = kpiSeries(days, leads, acts, now, hosp ? deals : undefined, range.days);
  const tot = stats.reduce((a, s) => ({ spend: a.spend + s.spend, leads: a.leads + s.leads, demos: a.demos + s.demos }), { spend: 0, leads: 0, demos: 0 });
  const ranked = [...stats].sort((a, b) => b.leads - a.leads);

  // CPL comparison (hbar, cheapest first). Email has tool cost only, so it is labelled rather than hidden.
  // Mailchimp carries tool cost only (no media spend); it is included and marked, not hidden.
  const cplRows = stats.filter((s) => s.leads > 0 && s.spend > 0).map((s) => ({ label: s.channel === "email" ? `${shortName(s.name)} *` : shortName(s.name), value: Math.round(s.cpl), note: m.cplNote(s.leads, CHANNEL_LABEL[s.channel], s.channel === "email") })).sort((a, b) => a.value - b.value);
  const best = [...stats].filter((s) => s.demos >= 3 && s.spend > 0 && s.channel !== "email").sort((a, b) => a.costPerDemo - b.costPerDemo)[0];
  const email = stats.find((s) => s.channel === "email" && s.demos > 0);

  // Spend share by channel (5 campaign channels = 5 slices, no fold needed).
  const byCh = CHANNELS.map((ch) => {
    const xs = stats.filter((s) => s.channel === ch);
    const spend = xs.reduce((a, s) => a + s.spend, 0), l = xs.reduce((a, s) => a + s.leads, 0), d = xs.reduce((a, s) => a + s.demos, 0);
    return { ch, spend, leads: l, demos: d, n: xs.length, live: xs.filter((s) => s.status === "live").length, cpl: ratio(spend, l), cpd: ratio(spend, d) };
  }).filter((c) => c.n > 0).sort((a, b) => b.spend - a.spend);
  // Top 3 + Other keeps the donut to 4 slices; the list under it carries every channel.
  const donut = [...byCh.slice(0, 3).map((c) => ({ key: c.ch as string, label: CHANNEL_CHIP[c.ch], n: c.spend })), ...(byCh.length > 3 ? [{ key: "other", label: `Other (${byCh.slice(3).map((c) => CHANNEL_CHIP[c.ch]).join(", ")})`, n: byCh.slice(3).reduce((a, c) => a + c.spend, 0) }] : [])];

  // AUD-200 (UXA-067): spend against leads, one point per campaign, with a median cost-per-lead guide.
  const scatter = spendVsLeads(stats.map((s) => ({ id: s.id, label: shortName(s.name), spend: s.spend, leads: s.leads })));

  // Radar: scores + the raw value behind each score.
  const scores = radarScores(stats);
  const radarCampaigns: RadarCampaign[] = ranked.map((s) => ({
    id: s.id, label: shortName(s.name), scores: scores.get(s.id)!,
    raw: [numCompact(s.reach), pct(s.engagementRate, 1), pct(s.ctr, 2), pct(s.leadRate, 1), s.spend === 0 ? "no spend" : Number.isFinite(s.cpl) ? `${inrCompact(s.cpl)} ${m.radarCpl}` : "No data"],
  }));

  // Radar default: the three campaigns with the fullest profile (mean score), one per channel, so shapes are readable.
  const meanScore = (id: string) => meanOf(scores.get(id)!);
  const radarInit = [...stats].sort((a, b) => meanScore(b.id) - meanScore(a.id)).filter((s, i, xs) => xs.findIndex((x) => x.channel === s.channel) === i).slice(0, 3).map((s) => s.id);
  // Import stats from the sync log (CSV bridge is the live inbound path in MVP).
  const nowMs = new Date(now).getTime();
  const imports = CHANNELS.map((ch) => {
    const runs = syncRuns.filter((r) => r.integrationId === src[ch].id).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
    const week = runs.filter((r) => nowMs - new Date(r.startedAt).getTime() < 7 * 86400e3);
    return { ch, ...src[ch], last: runs[0], rows: week.reduce((a, r) => a + r.rowsIn, 0), rejected: week.reduce((a, r) => a + r.rowsRejected, 0), failed: week.filter((r) => r.status === "failed").length };
  });
  const districts = [...new Set([...accounts.map((a) => a.district), ...leads.map((l) => l.city)].filter(Boolean))].sort();
  const yyyymm = dayKey(now).slice(0, 7).replace("-", "");

  const cols: Column<CampaignStats>[] = [
    { key: "name", header: "Campaign", mobile: "title", className: "max-w-[300px]", cell: (s) => (
      <div className="min-w-0">
        <Link href={`/campaigns/${s.id}`} className="block truncate font-medium text-ink hover:text-accent">{s.name}</Link>
        <span className="hidden font-mono text-12 text-ink-3 md:inline">{s.utmCampaign} · from {fmtDate(s.startDate + "T06:00:00Z")}</span>
      </div>
    ) },
    { key: "ch", header: "Channel", cell: (s) => <ChannelMark channel={s.channel} withLabel /> },
    { key: "status", header: "Status", cell: (s) => <Badge tone={STATUS_TONE[s.status]}>{STATUS_LABEL[s.status]}</Badge> },
    { key: "budget", header: "Budget", align: "right", cell: (s) => (s.budget > 0 ? inr(s.budget) : <span className="text-ink-3">Not set</span>) },
    { key: "spend", header: "Spend", align: "right", mobile: "fact", cell: (s) => <span><span className="md:hidden">{CHANNEL_CHIP[s.channel]} · </span>{inr(s.spend)}</span> },
    { key: "reach", header: "Reach", align: "right", cell: (s) => numCompact(s.reach) },
    { key: "ctr", header: <span title="Clicks / impressions. WhatsApp and email: clicks / delivered.">CTR<sup className="ms-0.5 text-ink-3">†</sup></span>, align: "right", cell: (s) => pct(s.ctr, 2) },
    { key: "cpl", header: "CPL", align: "right", cell: (s) => (s.spend === 0 ? <span className="text-ink-3" title="Tool cost only">₹0</span> : money(s.cpl)) },
    { key: "leads", header: m.th.leads, align: "right", mobile: "fact", className: "font-medium", cell: (s) => <span>{s.leads}<span className="md:hidden"> {m.mobileFact(s.leads, s.demos).replace(`${s.leads} `, "")}</span></span> },
    { key: "demos", header: m.th.demos, align: "right", cell: (s) => s.demos },
    { key: "conv", header: m.th.conv, align: "right", cell: (s) => <span className={cn(s.leads < 20 && "text-ink-2")}>{pct(s.leadToDemo, 0)}{s.leads < 20 && <SmallSample className="ms-1" />}</span> },
    { key: "gap", header: <span title="Platform leads minus CRM leads">Gap</span>, align: "right", cell: (s) => <span className={cn(s.gap !== 0 && "text-warn-ink")} title="Platform-reported leads minus leads found in the CRM">{s.gap > 0 ? `+${s.gap}` : s.gap}</span> },
    { key: "next", header: <span className="sr-only">Next step</span>, cell: (s) => {
      const c = campaigns.find((x) => x.id === s.id);
      return (
        <span className="inline-flex items-center gap-2 whitespace-nowrap">
          {(s.status === "draft" || s.status === "paused") && <ActionButton can="editCampaigns" size="sm" variant={s.status === "draft" ? "primary" : "secondary"} action={setCampaignStatus.bind(null, s.id, "live", c?.version)}>{s.status === "draft" ? "Activate" : "Resume"}</ActionButton>}
          <Link href={`/campaigns/${s.id}`} className="text-[12px] font-medium text-accent hover:underline">Edit</Link>
        </span>
      );
    } },
    { key: "open", header: <span className="sr-only">Open</span>, mobile: "action", className: "md:hidden", cell: (s) => <Link href={`/campaigns/${s.id}`} className="font-medium text-accent">Open</Link> },
  ];

  // Action-first (axiom revamp): the live campaign costing the most per lead is the one to look at now.
  const costly = [...stats].filter((s) => s.status === "live" && s.spend > 0 && s.leads > 0 && Number.isFinite(s.cpl)).sort((a, b) => b.cpl - a.cpl)[0];
  const nextCampaign = costly && stats.filter((s) => s.spend > 0 && s.leads > 0).length > 1 ? <NextAction compact kicker="Do this next" title={`Review ${shortName(costly.name)}`} body={`It costs ${inr(Math.round(costly.cpl))} per lead, the highest of your live campaigns. Open it to adjust the budget or pause it.`} cta="Open campaign" href={`/campaigns/${costly.id}`} /> : null;

  return (
    <>
      <PageHeader eyebrow="Marketing" title="Campaigns"
        sub={m.sub}
        actions={<><ImportCsvDialog campaigns={campaigns.map((c) => ({ id: c.id, name: c.name, channel: c.channel }))} /><NewCampaignDialog districts={districts} yyyymm={yyyymm} /></>} />

      <DateRangeControl range={range} basePath="/campaigns" params={sp} className="mb-4" />
      {nextCampaign && <div className="mb-4">{nextCampaign}</div>}

      <Stagger className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <StaggerItem className={`${scatter.points.length ? "order-2" : "order-1"} grid grid-cols-2 gap-3 sm:gap-4 lg:col-span-12 lg:grid-cols-5 max-sm:[&_svg[preserveAspectRatio]]:hidden max-sm:[&>div]:p-3 max-sm:[&_.text-\[26px\]]:text-[20px]`}>
          <Kpi label={`Spend · ${range.short}`} metric="M8" value={k.cur.spend} format="inrCompact" spark={k.spendW} foot={<>{Number.isFinite(k.d.spend) ? `${k.d.spend >= 0 ? "+" : "−"}${pct(Math.abs(k.d.spend), 1)} vs ${range.prior}` : "no prior period"} · {inrCompact(tot.spend)} in {range.short}</>} />
          <Kpi label={m.kLeads} metric="M9" value={k.cur.leads} spark={k.leadsW} delta={k.d.leads} deltaLabel="" foot={<>vs {range.prior} · {tot.leads} in {range.short} · campaign-attributed, of {leads90.length} leads in total (IST)</>} />
          <Kpi label={m.kCpl} metric="M9" value={k.cur.cpl} format="inr" spark={k.cplW} delta={k.d.cpl} deltaLabel="" goodWhen="down" foot={<>vs {range.prior} · first touch</>} />
          <Kpi label={m.kDemos} metric="M10" value={k.cur.demos} spark={k.demosW} delta={k.d.demos} deltaLabel="" foot={<>{m.kDemosFoot}</>} />
          <Kpi label={m.kCpd} metric="M11" value={k.cur.cpd} format="inr" spark={k.cpdW} delta={k.d.cpd} deltaLabel="" goodWhen="down" className="col-span-2 lg:col-span-1" foot={<>vs {range.prior} · {inrCompact(ratio(tot.spend, tot.demos))} over {range.short}</>} />
        </StaggerItem>

        <StaggerItem className={`${scatter.points.length ? "order-1" : "order-2"} lg:col-span-12`}>
          <Card>
            <CardBody>
              <SpendLeads points={scatter.points} medianCpl={scatter.medianCpl} excluded={scatter.excluded} period={range.short} title={`Spend against ${m.th.leads.toLowerCase()}`}
                question="Which campaigns cost more than they return?" campaignHeader="Campaign" leadsLabel={m.th.leads} />
            </CardBody>
          </Card>
        </StaggerItem>

        <StaggerItem className="order-4 lg:col-span-7">
          <Card className="h-full">
            <CardHeader title={m.cheapest} sub={m.cheapestSub} />
            <CardBody>
              <HBar label={`${m.cplAria}, lowest first. ${cplRows.map((r) => `${r.label} ${inr(r.value)}`).join(", ")}`} data={cplRows} format="inr" highlight={cplRows[0]?.label} labelWidth={176} valueLabel={m.cplValue} />
              {best && <p className="mt-3 rounded-sm bg-accent-soft px-3 py-2 text-[12px] leading-5 text-ink-2"><Link href={`/campaigns/${best.id}`} className="font-medium text-ink hover:text-accent">{best.name}</Link>{m.best(inr(best.costPerDemo))}{email && <>{m.email(shortName(email.name), inr(email.costPerDemo))}</>}</p>}
            </CardBody>
          </Card>
        </StaggerItem>
        <StaggerItem className="order-5 lg:col-span-5">
          <Card className="h-full">
            <CardHeader title="Where did the spend go?" sub={`Share of spend by channel, ${range.short}`} />
            <CardBody>
              <ShareBars label={`Spend share by channel. ${donut.map((d) => `${d.label} ${inrCompact(d.n)}`).join(", ")}`} data={donut} format="inrCompact" total={{ value: inrCompact(tot.spend), label: "total spend" }} />
              <ul className="mt-4 space-y-1.5 border-t border-line pt-3 text-[12px]">
                {byCh.map((c) => (
                  <li key={c.ch} className="flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-2"><ChannelMark channel={c.ch} withLabel />
                      {!src[c.ch].connected && <Link href={`/integrations/${src[c.ch].id}`} title={`${src[c.ch].name} is not connected. Open integration.`}><StatusChip status="showcase" label="Not connected" /></Link>}
                    </span>
                    <span className="shrink-0 text-ink-3 num">{m.donutLeads(c.leads)} · {Number.isFinite(c.cpd) ? m.perUnit(inrCompact(c.cpd)) : m.noUnit}</span>
                  </li>
                ))}
              </ul>
            </CardBody>
          </Card>
        </StaggerItem>

        <StaggerItem className="order-3 lg:col-span-12">
          <Card>
            <CardHeader title="All campaigns" sub={`${campaigns.filter((c) => c.status === "live").length} live of ${campaigns.length}. Sorted by CRM leads, ${range.label}.`} />
            <DataTable rows={ranked} columns={cols} rowKey={(s) => s.id} minWidth={1160} caption={m.tableCaption} />
          </Card>
        </StaggerItem>

        <StaggerItem className="order-6 lg:col-span-7">
          <Card className="h-full">
            <CardHeader title="How do campaigns differ in reach profile?" sub="Reach, engagement, CTR, lead rate and cost efficiency, scored 0–100 by position among campaigns. Pick up to 3." />
            <CardBody>
              <RadarPicker campaigns={radarCampaigns} initial={radarInit} total={stats.length} />
            </CardBody>
          </Card>
        </StaggerItem>
        <StaggerItem className="order-7 lg:col-span-5">
          <Card className="h-full">
            <CardHeader title="Imports and sources"  sub="Platform rows arrive by CSV export. Not connected = no live link to the platform yet; open Integrations to connect." />
            <CardBody className="space-y-0 px-0 sm:px-0">
              <ul className="divide-y divide-line border-y border-line">
                {imports.map((r) => (
                  <li key={r.ch} className="px-4 py-2.5 sm:px-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-2 text-[13px] text-ink"><ChannelMark channel={r.ch} /><span className="truncate">{r.name}</span></span>
                      {r.connected ? <StatusChip status="connected" /> : <Link href={`/integrations/${r.id}`} aria-label={`${r.name}: not connected, open integration`}><StatusChip status="showcase" label="Not connected" /></Link>}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-3 text-[12px] text-ink-3 num">
                      <span>{r.last ? `CSV import · last ${fmtDateTime(r.last.startedAt)}` : "No CSV imports yet"}</span>
                      <span>{num(r.rows)} rows this week</span>
                      {r.rejected > 0 && <span className="text-warn-ink">{r.rejected} rejected</span>}
                      {r.failed > 0 && <span className="text-danger">{r.failed} failed file{r.failed > 1 ? "s" : ""}</span>}
                    </div>
                  </li>
                ))}
              </ul>
              <p className="px-4 pt-3 text-[12px] leading-5 text-ink-3 sm:px-5">Rejected rows had a <span className="font-mono text-12">utm_campaign</span> that matches no campaign. Fix the UTM, then re-import that file.</p>
            </CardBody>
          </Card>
        </StaggerItem>
      </Stagger>
      <p className="mt-6 text-12 text-ink-3">{ctx.session.demo && <><StatusChip status="sample" className="me-1.5" />{m.foot} · </>}{num(days.length)} campaign-day rows. † CTR is clicks / impressions; for WhatsApp and email it is clicks / delivered.</p>
    </>
  );
}
