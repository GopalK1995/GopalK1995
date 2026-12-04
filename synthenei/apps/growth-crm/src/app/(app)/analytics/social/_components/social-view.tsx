"use client";
// Social page body: post timeline strip (mark height = reach, colour = kind, direct labels), sortable ledger, followers + reach trend on one
// shared axis, and a per-post sheet with its daily curve. Unknown metrics render "Not reported", never 0.
import { useMemo, useState, useTransition } from "react";
import { RefreshCw } from "lucide-react";
import { useTranslations } from "next-intl";
import { LineTrend } from "@/components/charts/lazy";
import { Chart } from "@/components/charts/chart";
import { Marker, markerPath, type MarkerShape } from "@/components/charts/marker";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { toastResult } from "@/components/ui/toast";
import { fmtDate, fmtDateY, num, pct } from "@/lib/format";
import type { PostKind } from "@/lib/connectors/meta/organic/types";
import type { SocialPostView, SocialView } from "@/lib/connectors/meta/organic/view";
import { refreshSocialNow } from "../actions";

const KIND_COLOR: Record<PostKind, string> = { feed: "var(--chart-1)", reel: "var(--chart-2)", story: "var(--chart-3)", carousel: "var(--chart-4)", video: "var(--chart-5)" };
// Colour is never the only cue for a post kind: each kind also has its own shape (legend, table and timeline).
const KIND_SHAPE: Record<PostKind, MarkerShape> = { feed: "circle", reel: "square", story: "diamond", carousel: "triangle", video: "plus" };
type SortKey = "postedAt" | "reach" | "impressions" | "likes" | "comments" | "shares" | "saves" | "engagement";
const valueOf = (p: SocialPostView, k: SortKey): number | string | null => (k === "postedAt" ? p.postedAt : k === "engagement" ? p.engagement : p.metrics[k]);

export function SocialBody({ view, canManage }: { view: SocialView; canManage: boolean }) {
  const t = useTranslations("social");
  const [open, setOpen] = useState<SocialPostView | null>(null);
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "postedAt", dir: -1 });
  const [pending, start] = useTransition();
  // AUD-100: several Pages / Instagram accounts can be connected; "all" sums them (the default), or one account is shown alone.
  const [account, setAccount] = useState<string>("all");
  const selected = account !== "all" && view.accounts.some((a) => a.id === account) ? account : "all";
  const posts = useMemo(() => (selected === "all" ? view.posts : view.posts.filter((p) => p.accountId === selected)), [view.posts, selected]);
  const trend = selected === "all" ? view.trend : view.trendByAccount[selected] ?? [];
  const n = (v: number | null) => (v === null ? <span className="text-ink-3">{t("notReported")}</span> : num(v));
  const kindLabel = (k: PostKind) => t(`kind${k[0]!.toUpperCase()}${k.slice(1)}`);
  const platformLabel = (p: string) => t(p === "instagram" ? "platformInstagram" : "platformFacebook");
  // AUD-194 (UXA-041): an account is "Platform · Name"; a raw numeric id or an empty name never reaches the screen.
  const accountName = (a: { name: string; username?: string | null }) => (a.name.trim() && !/^\d{6,}$/.test(a.name.trim()) ? a.name.trim() : a.username ? `@${a.username.replace(/^@/, "")}` : t("unnamedAccount"));
  const tableLabels = { chart: t("chartChart"), table: t("chartTable"), toggle: t("chartToggle"), noData: t("notReported") };

  const rows = useMemo(() => [...posts].sort((a, b) => {
    const x = valueOf(a, sort.key), y = valueOf(b, sort.key);
    if (x === null && y === null) return 0;
    if (x === null) return 1;   // unknown always sorts last, whichever direction
    if (y === null) return -1;
    return (typeof x === "string" ? x.localeCompare(String(y)) : x - Number(y)) * sort.dir;
  }), [posts, sort]);

  // The toast can be missed, so the outcome also stays written beside the button.
  const [outcome, setOutcome] = useState<{ ok: boolean; text: string } | null>(null);
  const refresh = () => { setOutcome(null); start(async () => {
    if (!view.connectionId) return;
    const r = await refreshSocialNow(view.connectionId).catch(() => null);
    const message = r?.message || t("refreshFailed"), sub = r?.ok ? r.sub : undefined;
    toastResult({ ok: !!r?.ok, message, sub });
    setOutcome({ ok: !!r?.ok, text: sub ? `${message}. ${sub}` : message });
  }); };
  // One Meta fault usually hits every account: a reason shared by several is printed once, under the list.
  const reasons = view.accounts.filter((a) => a.status === "error" || a.status === "needs_attention").map((a) => a.lastError ?? a.status ?? "");
  const shared = [...new Set(reasons.filter((r, i) => reasons.indexOf(r) !== i))];

  const cols: { key: SortKey; label: string }[] = [
    { key: "reach", label: t("colReach") }, { key: "impressions", label: t("colImpressions") }, { key: "likes", label: t("colLikes") }, { key: "comments", label: t("colComments") },
    { key: "shares", label: t("colShares") }, { key: "saves", label: t("colSaves") }, { key: "engagement", label: t("colEngagement") },
  ];
  const sortBtn = (key: SortKey, label: string) => (
    <button type="button" onClick={() => setSort((s) => ({ key, dir: s.key === key ? (s.dir === 1 ? -1 : 1) : -1 }))} className="inline-flex items-center gap-1 hover:text-ink">
      {label}<span aria-hidden className="text-12">{sort.key === key ? (sort.dir === 1 ? "▲" : "▼") : ""}</span>
    </button>
  );
  const ariaSort = (key: SortKey) => (sort.key === key ? (sort.dir === 1 ? "ascending" : "descending") : "none");

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-13 text-ink-2">
        <span>{view.lastSyncedAt ? t("lastSynced", { when: fmtDateY(view.lastSyncedAt) }) : t("neverSynced")} · {t("syncEvery")}</span>
        {!view.demo && view.connectionId && (
          <Button variant="quiet" size="sm" onClick={refresh} disabled={pending || !canManage} disabledReason={canManage ? undefined : t("deniedBody")} aria-busy={pending}>
            <RefreshCw className={pending ? "animate-spin" : ""} aria-hidden />{t("refresh")}
          </Button>
        )}
      </div>

      {outcome && <p role={outcome.ok ? "status" : "alert"} className={outcome.ok ? "text-13 text-ink-2" : "text-13 text-danger"} data-testid="refresh-outcome">{outcome.text}</p>}

      {view.accounts.length > 1 && (
        <Card>
          <CardHeader title={t("accountsHeading")} />
          <CardBody>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <label htmlFor="social-account" className="text-13 text-ink-2">{t("filterLabel")}</label>
              <select id="social-account" value={selected} onChange={(e) => setAccount(e.target.value)} className="h-11 rounded-control border border-field-line bg-surface px-2 text-13 text-ink md:h-8" data-cy="social-account-filter">
                <option value="all">{t("filterAll", { count: view.accounts.length })}</option>
                {view.accounts.map((a) => <option key={a.id} value={a.id}>{platformLabel(a.platform)} · {accountName(a)}</option>)}
              </select>
            </div>
            <ul className="grid gap-1.5 text-13" data-testid="social-accounts">
              {view.accounts.map((a) => {
                const bad = a.status === "error" || a.status === "needs_attention";
                return (
                  <li key={a.id} data-account={a.id} data-status={a.status ?? "none"} className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <span className="font-medium text-ink">{platformLabel(a.platform)} · {accountName(a)}{a.username ? <span className="font-normal text-ink-3"> @{a.username.replace(/^@/, "")}</span> : null}</span>
                    <span className={bad ? "font-medium text-danger" : "text-ink-3"}>{bad ? shared.includes(a.lastError ?? a.status ?? "") ? t("accountFailedShort") : t("accountFailed", { detail: a.lastError ?? a.status ?? "" }) : a.lastSyncedAt ? t("accountOk", { when: fmtDateY(a.lastSyncedAt) }) : t("accountNever")}</span>
                  </li>
                );
              })}
            </ul>
            {shared.map((f) => <p key={f} className="mt-2 text-13 text-danger">{t("accountFailed", { detail: f })}</p>)}
          </CardBody>
        </Card>
      )}

      <Card>
        <CardHeader title={t("timelineTitle")} sub={t("timelineHelp")} />
        <CardBody>
          <Chart hideTitle title={t("timelineTitle")} isEmpty={posts.length === 0} labels={tableLabels} source="Instagram and Facebook" empty={{ title: t("timelineEmpty"), body: t("timelineEmptyBody") }}
            columns={[{ key: "post", header: t("colPost") }, { key: "kind", header: t("colKind"), align: "left" }, { key: "reach", header: t("colReach"), format: "num" }]}
            rows={[...posts].sort((a, b) => Date.parse(b.postedAt) - Date.parse(a.postedAt)).map((p) => ({ post: `${fmtDate(p.postedAt)} · ${p.caption ? p.caption.slice(0, 60) : kindLabel(p.kind)}`, kind: kindLabel(p.kind), reach: p.metrics.reach }))}>
            <Timeline posts={posts} onOpen={setOpen} kindLabel={kindLabel} label={(c, f, to) => t("timelineLabel", { count: c, from: f, to })} />
          </Chart>
        </CardBody>
      </Card>

      {trend.length > 1 && (
        <Card>
          <CardHeader title={t("trendTitle")} sub={t("trendHelp")} />
          <CardBody>
            <Chart hideTitle title={t("trendTitle")} labels={tableLabels} source="Instagram and Facebook" empty={{ title: t("trendEmpty"), body: t("trendEmptyBody") }}
              columns={[{ key: "day", header: t("colDay") }, { key: "followers", header: t("trendFollowers"), format: "num" }, { key: "reach", header: t("trendReach"), format: "num" }]}
              rows={trend.map((d) => ({ day: fmtDate(d.day), followers: d.followers, reach: d.reach }))}>
              <LineTrend label={t("trendTitle")} xKey="date" yFormat="numCompact" height={220}
                data={trend.map((d) => ({ date: d.day, followers: d.followers, reach: d.reach }))}
                series={[{ key: "followers", label: t("trendFollowers"), color: "var(--chart-1)" }, { key: "reach", label: t("trendReach"), color: "var(--chart-3)", dashed: true }]} />
            </Chart>
          </CardBody>
        </Card>
      )}

      <Card>
        <CardHeader title={t("ledgerTitle")} sub={view.synced.total ? `${view.synced.done}/${view.synced.total}` : undefined} />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] border-collapse text-12">
            <thead>
              <tr className="border-b border-line text-start text-12 font-medium uppercase tracking-[0.05em] text-ink-3">
                <th className="h-9 px-3">{t("colPost")}</th>
                <th className="h-9 px-3">{t("colKind")}</th>
                <th className="h-9 px-3" aria-sort={ariaSort("postedAt")}>{sortBtn("postedAt", t("colPosted"))}</th>
                {cols.map((c) => <th key={c.key} className="h-9 px-3 text-end" aria-sort={ariaSort(c.key)}>{sortBtn(c.key, c.label)}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id} className="border-b border-line last:border-0 hover:bg-paper-2">
                  <td className="max-w-[260px] px-3 py-2">
                    <button type="button" onClick={() => setOpen(p)} className="block w-full truncate text-start font-medium text-ink hover:underline" data-cy="social-post">{p.caption || `${kindLabel(p.kind)} · ${fmtDate(p.postedAt)}`}</button>
                    <span className="text-12 text-ink-3">{platformLabel(p.platform)} · {p.accountName}{p.status === "expired" && p.kind === "story" ? ` · ${t("statusExpired")}` : ""}</span>
                  </td>
                  <td className="px-3"><span className="inline-flex items-center gap-1.5"><Marker shape={KIND_SHAPE[p.kind]} color={KIND_COLOR[p.kind]} />{kindLabel(p.kind)}</span></td>
                  <td className="whitespace-nowrap px-3">{fmtDate(p.postedAt)}</td>
                  <td className="px-3 text-end num">{n(p.metrics.reach)}</td>
                  <td className="px-3 text-end num">{n(p.metrics.impressions)}</td>
                  <td className="px-3 text-end num">{n(p.metrics.likes)}</td>
                  <td className="px-3 text-end num">{n(p.metrics.comments)}</td>
                  <td className="px-3 text-end num">{n(p.metrics.shares)}</td>
                  <td className="px-3 text-end num">{n(p.metrics.saves)}</td>
                  <td className="px-3 text-end num">{p.engagement === null ? <span className="text-ink-3">{t("notReported")}</span> : pct(p.engagement, 1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Sheet open={!!open} onOpenChange={(o) => { if (!o) setOpen(null); }}>
        {open && (
          <SheetContent title={open.caption || kindLabel(open.kind)} description={`${platformLabel(open.platform)} · ${fmtDateY(open.postedAt)}`}>
            <div className="grid gap-4">
              <h3 className="text-13 font-bold text-ink">{t("sheetCurve")}</h3>
              {open.series.some((s) => s.reach !== null) ? (
                <>
                  <p className="text-12 text-ink-2">{t("sheetCurveHelp")}</p>
                  <Chart hideTitle title={t("sheetCurve")} labels={tableLabels} headingAs="h4"
                    columns={[{ key: "day", header: t("colDay") }, { key: "reach", header: t("colReach"), format: "num" }, { key: "impressions", header: t("colImpressions"), format: "num" }]}
                    rows={open.series.map((s) => ({ day: fmtDate(s.day), reach: s.reach, impressions: s.impressions }))}>
                    <LineTrend label={t("sheetCurve")} xKey="date" yFormat="numCompact" height={180}
                      data={open.series.map((s) => ({ date: s.day, reach: s.reach, impressions: s.impressions }))}
                      series={[{ key: "reach", label: t("colReach"), color: "var(--chart-1)" }, { key: "impressions", label: t("colImpressions"), color: "var(--chart-3)", dashed: true }]} />
                  </Chart>
                </>
              ) : <p className="text-13 text-ink-2">{t("sheetNoCurve")}</p>}
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-13">
                {([["colReach", open.metrics.reach], ["colImpressions", open.metrics.impressions], ["colLikes", open.metrics.likes], ["colComments", open.metrics.comments], ["colShares", open.metrics.shares], ["colSaves", open.metrics.saves]] as const).map(([k, v]) => (
                  <div key={k}><dt className="text-12 text-ink-3">{t(k)}</dt><dd className="num font-medium">{n(v)}</dd></div>
                ))}
              </dl>
              {open.permalink && <a href={open.permalink} target="_blank" rel="noopener noreferrer" className="text-13 font-medium text-accent hover:underline">{t("openPost", { platform: platformLabel(open.platform) })}</a>}
            </div>
          </SheetContent>
        )}
      </Sheet>
    </div>
  );
}

/** One mark per post on a date axis. Height = reach (unknown reach = hairline on the baseline), colour = kind, top three labelled directly. */
function Timeline({ posts, onOpen, kindLabel, label }: { posts: SocialPostView[]; onOpen: (p: SocialPostView) => void; kindLabel: (k: PostKind) => string; label: (count: number, from: string, to: string) => string }) {
  const W = 900, H = 190, PAD = { l: 8, r: 8, t: 28, b: 26 }, ih = H - PAD.t - PAD.b, iw = W - PAD.l - PAD.r;
  if (!posts.length) return null;
  const ts = posts.map((p) => Date.parse(p.postedAt)), min = Math.min(...ts), max = Math.max(...ts), span = Math.max(1, max - min);
  const maxReach = Math.max(1, ...posts.map((p) => p.metrics.reach ?? 0));
  const x = (v: number) => PAD.l + ((v - min) / span) * iw;
  const top = new Set([...posts].filter((p) => p.metrics.reach !== null).sort((a, b) => (b.metrics.reach ?? 0) - (a.metrics.reach ?? 0)).slice(0, 3).map((p) => p.id));
  // AUD-194: evenly spaced in time; a span of a few days (or one post) must not print the same date several times.
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => min + f * span).filter((tk, i, all) => i === 0 || fmtDate(new Date(tk).toISOString()) !== fmtDate(new Date(all[i - 1]).toISOString()));
  const kinds = [...new Set(posts.map((p) => p.kind))];
  return (
    <div>
      <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-12 text-ink-2">
        {kinds.map((k) => <li key={k} className="inline-flex items-center gap-1.5"><Marker shape={KIND_SHAPE[k]} color={KIND_COLOR[k]} />{kindLabel(k)}</li>)}
      </ul>
      <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label={label(posts.length, fmtDate(new Date(min).toISOString()), fmtDate(new Date(max).toISOString()))} className="h-auto w-full">
        <line x1={PAD.l} x2={W - PAD.r} y1={H - PAD.b} y2={H - PAD.b} stroke="var(--line-strong)" />
        {ticks.map((tk, i) => <text key={i} x={x(tk)} y={H - 8} fontSize={12} fill="var(--ink-3)" textAnchor={i === 0 ? "start" : i === ticks.length - 1 ? "end" : "middle"}>{fmtDate(new Date(tk).toISOString())}</text>)}
        {posts.map((p) => {
          const h = p.metrics.reach === null ? 2 : Math.max(3, (p.metrics.reach / maxReach) * ih), cx = x(Date.parse(p.postedAt)), y = H - PAD.b - h;
          return (
            <g key={p.id} role="button" tabIndex={0} aria-label={`${kindLabel(p.kind)}, ${fmtDate(p.postedAt)}, ${p.metrics.reach === null ? "reach not reported" : `reach ${num(p.metrics.reach)}`}`}
              onClick={() => onOpen(p)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(p); } }} className="cursor-pointer focus-ring" data-cy="social-mark">
              <rect x={cx - 8} y={PAD.t} width={16} height={ih} fill="transparent" />
              <rect x={cx - 4} y={y} width={8} height={h} rx={2} fill={KIND_COLOR[p.kind]} opacity={p.metrics.reach === null ? 0.5 : 1} />
              <path transform={`translate(${cx} ${y})`} d={markerPath(KIND_SHAPE[p.kind], 11)} fill={KIND_COLOR[p.kind]} stroke="var(--surface)" strokeWidth={1.5} opacity={p.metrics.reach === null ? 0.5 : 1} />
              {top.has(p.id) && <text x={cx} y={y - 11} fontSize={12} fontWeight={600} fill="var(--ink-2)" textAnchor="middle" className="num">{num(p.metrics.reach ?? 0)}</text>}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
