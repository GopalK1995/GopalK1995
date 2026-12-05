"use client";
// Pipeline kanban (spec 5 /pipeline, 11.1). Pointer-event drag between columns on desktop, a keyboard and touch
// "Move to" menu on every card, and one column at a time on mobile (stage pills + horizontal swipe).
// Won asks for plan, seats, value and start date; Lost asks for a reason. The server action re-checks everything.
import { Callout } from "@/components/ui/callout";
import { EmptyState } from "@/components/ui/states";
import Link from "next/link";
import { AnimatePresence, LayoutGroup, m as motion, useReducedMotion } from "motion/react";
import { useEffect, useMemo, useRef, useState, useTransition, type PointerEvent as RPE } from "react";
import { useRouter } from "next/navigation";
import { ArrowRightLeft, CalendarClock, ChevronLeft, ChevronRight } from "lucide-react";
import type { DealStage } from "@/lib/data/types";
import { useSession, useVocab } from "@/components/shell/providers";
import { useFormatters } from "@/lib/use-formatters";
import { Avatar } from "@/components/ui/avatar";
import { DisabledReason } from "@/components/ui/disabled-reason";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Menu, MenuContent, MenuItem, MenuLabel, MenuTrigger } from "@/components/ui/dropdown";
import { Empty, th, thNum, td, tdNum } from "@/components/ui/misc";
import { DealStageBadge } from "@/components/ui/domain";
import { toast, toastResult } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { Segmented, TabCount, TabList } from "@/components/ui/tabs";
import { Chart } from "@/components/charts/chart";
import { Funnel } from "@/components/charts/funnel";
import { moveDeal } from "../actions";
import { field } from "../../leads/_lib/sales";
import { PipelineCharts } from "./pipeline-charts";
import { StageAgeTicks } from "./stage-age";
import { fill, type PipelineLabels } from "../_lib/labels";
import { DEFAULT_STAGE_MAX_DAYS } from "../_lib/stage-age";
import { Input } from "@/components/ui/form";
import { Select } from "@/components/ui/controls";

/** One column of the chosen pipeline. `outcome` decides Won/Lost behaviour; keys are data, never compared to literals. */
export type BoardStage = { key: string; label: string; probability: number; outcome: "open" | "won" | "lost" };
export type DealCard = {
  id: string; name: string; firm: string; contact: string | null; leadId: string; value: number; seats: number; plan: string; stayLine?: string;
  owner: string; days: number; version?: number; slaDays?: number; next: string | null; nextOverdue: boolean; stage: DealStage; close: string; prob: number; lostReason?: string;
};
const EASE = [0.22, 1, 0.36, 1] as const;

export function Board({ deals, stages, showEmpty = true, canMove, canMoveReason, masked, today, labels }: { deals: DealCard[]; stages: BoardStage[]; /** Empty state instead of empty columns (default pipeline only: a new pipeline shows its stages). */ showEmpty?: boolean; canMove: boolean; canMoveReason?: string | null; masked: boolean; today: string; labels: PipelineLabels }) {
  const { inr, inrCompact, dateShort: fmtDate } = useFormatters();
  const router = useRouter();
  const DEAL_STAGES = useMemo(() => stages.map((x) => x.key), [stages]);
  const meta = useMemo(() => Object.fromEntries(stages.map((x) => [x.key, x])) as Record<string, BoardStage>, [stages]);
  const outcomeOf = (k: string) => meta[k]?.outcome ?? "open";
  const vv = useVocab(), pl = vv.pl, DEAL_STAGE_LABEL = Object.fromEntries(stages.map((x) => [x.key, x.label])) as Record<string, string>, PLANS = pl.plans, LOST_REASONS = vv.lost.map(([key, label]) => ({ key, label })), tenantName = useSession().tenant.name;
  const [items, setItems] = useState(deals);
  const [animate, setAnimate] = useState(false); // layout animation only after a move the user caused
  const [conflict, setConflict] = useState<null | { owner: string }>(null);
  useEffect(() => { setItems(deals); setAnimate(false); }, [deals]);
  const [panel, setPanel] = useState<DealCard | null>(null); // Asana-style detail panel: click a card (not a drag) to open
  const [view, setView] = useState<"board" | "table" | "charts">("board");
  const [mStage, setMStage] = useState<DealStage>(() => DEAL_STAGES.find((s) => deals.some((d) => d.stage === s)) ?? DEAL_STAGES[0] ?? "");
  const [dlg, setDlg] = useState<null | { kind: "won" | "lost"; card: DealCard; to: string }>(null);
  const [err, setErr] = useState<string | null>(null);
  const [drag, setDrag] = useState<null | { id: string; x: number; y: number; ox: number; oy: number; w: number; over: DealStage | null }>(null);
  const start = useRef<{ id: string; x: number; y: number; ox: number; oy: number; w: number } | null>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const scrollBoard = (dir: 1 | -1) => boardRef.current?.scrollBy({ left: dir * 520, behavior: reduce ? "auto" : "smooth" });
  const [pending, startT] = useTransition();
  const reduce = useReducedMotion();

  const byStage = useMemo(() => Object.fromEntries(DEAL_STAGES.map((s) => [s, items.filter((d) => d.stage === s)])) as Record<DealStage, DealCard[]>, [items, DEAL_STAGES]);
  const prob = (k: string) => (meta[k]?.probability ?? 0) / 100;

  const commit = (card: DealCard, to: DealStage, extra?: Parameters<typeof moveDeal>[2]) => {
    const before = items;
    setAnimate(true); setConflict(null);
    setItems((xs) => xs.map((d) => (d.id === card.id ? { ...d, stage: to, days: 0, prob: prob(to), ...(extra?.won ? { value: extra.won.value, seats: extra.won.seats, plan: extra.won.plan } : {}) } : d)));
    startT(async () => {
      let r: Awaited<ReturnType<typeof moveDeal>>;
      try { r = await moveDeal(card.id, to, extra, card.version); }
      catch { setItems(before); toast(labels.moveFailed, undefined, { variant: "error" }); return; }
      if (r.ok) {
        const version = r.data?.version;
        if (version) setItems((xs) => xs.map((d) => (d.id === card.id ? { ...d, version } : d)));
        toastResult(r);
        return;
      }
      setItems(before); // rollback: the card goes back to its stage
      if (r.code === "conflict") setConflict({ owner: card.owner.split(" ")[0] });
      // A missing required field already says what to fill in ("Cannot move to X: fill in Next step first."); no generic sub-line on top.
      const missingFields = r.issues?.some((i) => i.path === "requiredFields");
      toast(r.message, missingFields ? undefined : r.sub ?? labels.moveFailed, { variant: "error" });
    });
  };
  const request = (card: DealCard, to: DealStage) => {
    if (to === card.stage) return;
    setErr(null);
    const o = outcomeOf(to);
    if (o === "won" || o === "lost") setDlg({ kind: o, card, to });
    else commit(card, to);
  };

  // ---------- pointer drag (desktop board)
  const onDown = (e: RPE<HTMLElement>, card: DealCard) => {
    if (!canMove || e.button !== 0 || e.pointerType === "touch" || (e.target as HTMLElement).closest("a,button")) return;
    const r = e.currentTarget.getBoundingClientRect();
    start.current = { id: card.id, x: e.clientX, y: e.clientY, ox: e.clientX - r.left, oy: e.clientY - r.top, w: r.width };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: RPE<HTMLElement>) => {
    const s = start.current; if (!s) return;
    if (!drag && Math.hypot(e.clientX - s.x, e.clientY - s.y) < 6) return;
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-stage]");
    setDrag({ id: s.id, x: e.clientX, y: e.clientY, ox: s.ox, oy: s.oy, w: s.w, over: (el?.dataset.stage as DealStage) ?? null });
  };
  const onUp = () => {
    const d = drag, s0 = start.current; start.current = null; setDrag(null);
    if (!d && s0) { const c = items.find((x) => x.id === s0.id); if (c) setPanel(c); return; }
    if (!d?.over) return;
    const card = items.find((x) => x.id === d.id);
    if (card) request(card, d.over);
  };
  const dragged = drag ? items.find((d) => d.id === drag.id) : null;

  const moveMenu = (card: DealCard) => !canMove ? (
    <DisabledReason reason={canMoveReason ?? labels.deniedReason}>
      <button type="button" className="inline-grid size-8 place-items-center rounded-chip text-ink-3 opacity-60" aria-label={`Move ${card.firm} to another stage`}><ArrowRightLeft className="size-4" aria-hidden /></button>
    </DisabledReason>
  ) : (
    <Menu>
      <MenuTrigger asChild>
        <button type="button" className="inline-grid size-8 place-items-center rounded-sm text-ink-3 outline-none hover:bg-paper-2 hover:text-ink focus-visible:ring-2 focus-visible:ring-ring" aria-label={`Move ${card.firm} to another stage`}>
          <ArrowRightLeft className="size-4" aria-hidden />
        </button>
      </MenuTrigger>
      <MenuContent>
        <MenuLabel>Move to</MenuLabel>
        {DEAL_STAGES.filter((s) => s !== card.stage).map((s) => (
          <MenuItem key={s} onSelect={() => request(card, s)} className={outcomeOf(s) === "lost" ? "text-danger" : undefined}>{DEAL_STAGE_LABEL[s]}{outcomeOf(s) !== "open" ? "…" : ""}</MenuItem>
        ))}
      </MenuContent>
    </Menu>
  );

  const cardBody = (card: DealCard) => (
    <>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          {masked ? <span className="block truncate text-[13px] font-medium text-ink">{card.firm}</span>
            : <Link href={`/leads/${card.leadId}`} className="block truncate text-[13px] font-medium text-ink hover:text-accent">{card.firm}</Link>}
          {card.contact && <span className="block truncate text-[12px] text-ink-3">{card.contact}</span>}
        </div>
        {moveMenu(card)}
      </div>
      <div className="mt-2 flex items-baseline justify-between gap-2">
        <span className="text-[14px] font-semibold text-ink num">{inr(card.value)}</span>
        <span className="text-[12px] text-ink-3 num">{card.stayLine ?? pl.seatsLine(card.seats, card.plan)}</span>
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="inline-flex min-w-0 items-center gap-1.5 text-[12px] text-ink-2"><Avatar name={card.owner} size={20} /><span className="truncate">{card.owner.split(" ")[0]}</span></span>
        <span className="flex items-center gap-1.5">
          {outcomeOf(card.stage) === "lost" && card.lostReason ? <span className="max-w-[120px] truncate text-12 text-ink-3" title={card.lostReason}>{card.lostReason}</span>
            : outcomeOf(card.stage) !== "won" && <StageAgeTicks days={card.days} max={card.slaDays ?? DEFAULT_STAGE_MAX_DAYS} labels={labels} />}
          {card.next && outcomeOf(card.stage) === "open" && (
            <span className={cn("inline-flex items-center gap-1 text-12 num", card.nextOverdue ? "font-medium text-danger" : "text-ink-3")} title="Next step date">
              <CalendarClock className="size-3" aria-hidden />{fmtDate(card.next)}
            </span>
          )}
        </span>
      </div>
    </>
  );

  const columnHead = (s: DealStage) => {
    const ds = byStage[s]; const sum = ds.reduce((a, d) => a + d.value, 0);
    return (
      <div className="px-3 pb-2 pt-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[13px] font-semibold text-ink">{DEAL_STAGE_LABEL[s]}</h2>
          <span className="text-[12px] text-ink-3 num"><span aria-hidden>{ds.length}</span><span className="sr-only">{pl.deals(ds.length)}</span></span>
        </div>
        <div className="mt-0.5 flex items-baseline justify-between gap-2 text-[12px] num">
          <span className="font-medium text-ink">{inrCompact(sum)}</span>
          {outcomeOf(s) === "open" && <span className="text-ink-3" title={`Weighted at ${Math.round(prob(s) * 100)}%`}>wtd {inrCompact(sum * prob(s))}</span>}
        </div>
      </div>
    );
  };

  // Stage conversion strip (M36), from each deal's current position.
  const open = DEAL_STAGES.filter((s) => outcomeOf(s) !== "lost");
  const reached = (i: number) => items.filter((d) => outcomeOf(d.stage) !== "lost" && open.indexOf(d.stage) >= i).length;

  // Linear funnel: each step is the deals that reached that stage or later (bar width = share of the first step).
  const funnel = open.map((s, i) => ({ key: s, label: DEAL_STAGE_LABEL[s], n: reached(i), step: i === 0 ? 1 : reached(i - 1) ? reached(i) / reached(i - 1) : Number.NaN, cum: reached(0) ? reached(i) / reached(0) : Number.NaN }));

  if (!items.length && (showEmpty || !stages.length)) return <div className="rounded-md border border-line bg-surface p-4"><Empty title={pl.emptyTitle}>{pl.emptyHint}</Empty></div>;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-end gap-3">
        <div className="flex items-center gap-2">
          {view === "board" && (
            <span className="hidden items-center gap-1 md:inline-flex">
              <span className="text-[12px] text-ink-3">{DEAL_STAGES.length} stages</span>
              <Button size="icon" variant="secondary" aria-label="Scroll board left" onClick={() => scrollBoard(-1)}><ChevronLeft /></Button>
              <Button size="icon" variant="secondary" aria-label="Scroll board right to Won and Lost" onClick={() => scrollBoard(1)}><ChevronRight /></Button>
            </span>
          )}
          <Segmented label="Pipeline view" value={view} onChange={setView} options={[{ value: "board", label: "Board" }, { value: "table", label: "Table" }, { value: "charts", label: "Charts" }]} />
        </div>
      </div>

      {conflict && (
        <Callout tone="warn" role="alert" data-testid="move-conflict" className="mb-3" title={fill(labels.conflictTitle, { owner: conflict.owner })}
          action={<><Button size="sm" variant="secondary" onClick={() => { setConflict(null); router.refresh(); }}>{labels.conflictReload}</Button><Button size="sm" variant="ghost" onClick={() => setConflict(null)}>{labels.conflictDismiss}</Button></>}>{labels.conflictBody}</Callout>
      )}
      {view === "charts" ? <PipelineCharts deals={items} stages={stages} today={today} /> : view === "table" ? (
        <div className="scrollbar-thin relative overflow-x-auto rounded-md border border-line bg-surface">
          <table className="w-full border-collapse" style={{ minWidth: 860 }} aria-label={pl.tableAria}>
            <thead><tr className="border-b border-line bg-paper/60">
              <th scope="col" className={th}>{pl.firmCol}</th>{!masked && <th scope="col" className={th}>Contact</th>}<th scope="col" className={th}>Stage</th>
              <th scope="col" className={thNum}>Value</th><th scope="col" className={thNum}>{pl.seatsCol}</th><th scope="col" className={th}>Owner</th>
              <th scope="col" className={thNum}>Days in stage</th><th scope="col" className={th}>Close</th><th scope="col" className={th}><span className="sr-only">Move</span></th>
            </tr></thead>
            <tbody>
              {[...items].sort((a, b) => DEAL_STAGES.indexOf(a.stage) - DEAL_STAGES.indexOf(b.stage) || b.value - a.value).map((d) => (
                <tr key={d.id} className="border-b border-line last:border-0 hover:bg-paper/60">
                  <td className={td}>{masked ? d.firm : <Link href={`/leads/${d.leadId}`} className="hover:text-accent">{d.firm}</Link>}</td>
                  {!masked && <td className={cn(td, "text-ink-2")}>{d.contact}</td>}
                  <td className={td}><DealStageBadge stage={d.stage} /></td>
                  <td className={tdNum}>{inr(d.value)}</td><td className={tdNum}>{d.seats}</td>
                  <td className={cn(td, "text-ink-2")}>{d.owner}</td>
                  <td className={tdNum}>{outcomeOf(d.stage) !== "open" ? "n/a" : d.days}</td>
                  <td className={cn(td, "text-ink-2 num")}>{fmtDate(d.close)}</td>
                  <td className={td}>{moveMenu(d)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          {/* Desktop and tablet board */}
          <LayoutGroup>
            <div ref={boardRef} className="scrollbar-thin relative hidden gap-3 overflow-x-auto pb-2 md:flex" onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={() => { start.current = null; setDrag(null); }}>
              {DEAL_STAGES.map((s) => (
                <section key={s} data-stage={s} aria-label={`${DEAL_STAGE_LABEL[s]}: ${pl.deals(byStage[s].length)}`}
                  className={cn("flex w-[248px] shrink-0 flex-col rounded-md border bg-paper-2/60 transition-colors duration-150",
                    drag?.over === s && dragged?.stage !== s ? "border-accent bg-accent-soft/50" : "border-line",
                    outcomeOf(s) === "won" && "bg-success-soft/40", outcomeOf(s) === "lost" && "bg-paper/60")}>
                  {columnHead(s)}
                  <ul className="flex min-h-24 flex-1 flex-col gap-2 px-2 pb-2">
                    {byStage[s].map((card) => (
                      <motion.li key={card.id} layout={!reduce && animate} layoutId={reduce || !animate ? undefined : `deal-${card.id}`} transition={{ duration: 0.15, ease: EASE }}
                        onPointerDown={(e) => onDown(e, card)}
                        className={cn("relative rounded-[14px] border border-line bg-surface p-3 shadow-1 transition-[box-shadow,transform] duration-150 hover:-translate-y-0.5 hover:shadow-2", canMove && "cursor-grab active:cursor-grabbing", drag?.id === card.id && "opacity-40")}>
                        {cardBody(card)}
                      </motion.li>
                    ))}
                    {!byStage[s].length && <li><EmptyState variant="inline" icon={false} title={canMove ? pl.drop : pl.noDeals} className="px-2 py-4" /></li>}
                  </ul>
                </section>
              ))}
            </div>
          </LayoutGroup>
          {drag && dragged && (
            <div aria-hidden className="pointer-events-none fixed z-50 rounded-sm border border-accent bg-surface p-2.5 shadow-pop" style={{ left: drag.x - drag.ox, top: drag.y - drag.oy, width: drag.w }}>
              {cardBody(dragged)}
            </div>
          )}

          {/* Mobile: one column at a time */}
          <div className="md:hidden">
            <TabList label="Stages" variant="plain" idPrefix="stage-tab" panelId="stage-panel" tabs={DEAL_STAGES.map((s) => ({ value: s, label: <TabCount label={DEAL_STAGE_LABEL[s]} count={byStage[s].length} /> }))} value={mStage} onChange={setMStage} className="scrollbar-thin -mx-4 mb-3 flex gap-1.5 overflow-x-auto px-4"
              tabClass={(on) => cn("inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring", on ? "border-navy-900 bg-navy-900 text-navy-ink" : "border-line-strong bg-surface text-ink-2")} />
            <section role="tabpanel" id="stage-panel" aria-labelledby={`stage-tab-${mStage}`} className="touch-pan-y rounded-md border border-line bg-paper-2/60"
              onPointerDown={(e) => { swipe.current = { x: e.clientX, y: e.clientY }; }}
              onPointerUp={(e) => {
                const s0 = swipe.current; swipe.current = null; if (!s0) return;
                const dx = e.clientX - s0.x, dy = e.clientY - s0.y;
                if (Math.abs(dx) < 60 || Math.abs(dy) > 40) return;
                const i = DEAL_STAGES.indexOf(mStage) + (dx < 0 ? 1 : -1);
                if (i >= 0 && i < DEAL_STAGES.length) setMStage(DEAL_STAGES[i]);
              }}>
              {columnHead(mStage)}
              <ul className="flex flex-col gap-2 px-2 pb-2">
                {byStage[mStage].map((card) => <li key={card.id} className="rounded-sm border border-line bg-surface p-3 shadow-1">{cardBody(card)}</li>)}
                {!byStage[mStage].length && <li className="px-2 py-6 text-center text-[13px] text-ink-3">{pl.noIn(DEAL_STAGE_LABEL[mStage])}</li>}
              </ul>
            </section>
            <p className="mt-2 text-center text-[12px] text-ink-3">Swipe left or right to change stage{canMove ? "; use the move button on a card to change its stage" : ""}.</p>
          </div>
        </>
      )}

      <AnimatePresence>
        {panel && (() => {
          const card = items.find((x) => x.id === panel.id) ?? panel;
          const idx = DEAL_STAGES.indexOf(card.stage);
          const nextKey = outcomeOf(card.stage) === "open" ? DEAL_STAGES.slice(idx + 1).find((k) => outcomeOf(k) !== "lost") : undefined;
          return (
            <>
              <motion.div key="scrim" className="fixed inset-0 z-40 bg-black/30" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} onClick={() => setPanel(null)} />
              <motion.aside key="panel" role="dialog" aria-label={`${card.firm} deal details`} className="fixed inset-y-3 end-3 z-50 flex w-[min(400px,calc(100vw-24px))] flex-col overflow-hidden rounded-[24px] border border-line bg-surface shadow-2"
                initial={{ x: 48, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 48, opacity: 0 }} transition={{ type: "spring", stiffness: 420, damping: 36 }}
                onKeyDown={(e) => e.key === "Escape" && setPanel(null)}>
                <div className="flex items-start justify-between gap-3 border-b border-line p-5">
                  <div className="min-w-0">
                    <div className="text-[12px] text-ink-3">Deal</div>
                    <h2 className="truncate text-[20px] font-semibold tracking-[-0.01em] text-ink">{card.firm}</h2>
                    <div className="mt-1"><DealStageBadge stage={card.stage} /></div>
                  </div>
                  <button type="button" autoFocus aria-label="Close details" onClick={() => setPanel(null)} className="grid size-9 place-items-center rounded-full text-ink-2 hover:bg-paper-2">✕</button>
                </div>
                <dl className="grid flex-1 content-start gap-4 overflow-y-auto p-5 text-[13px]">
                  <div><dt className="text-ink-3">Value</dt><dd className="num-mono text-[26px] font-semibold text-ink">{inr(card.value)}</dd></div>
                  <div className="grid grid-cols-2 gap-4">
                    <div><dt className="text-ink-3">Owner</dt><dd className="mt-1 inline-flex items-center gap-1.5 text-ink"><Avatar name={card.owner} size={22} />{card.owner}</dd></div>
                    <div><dt className="text-ink-3">In this stage</dt><dd className={cn("mt-1 text-ink num", card.days > (card.slaDays ?? DEFAULT_STAGE_MAX_DAYS) && "font-medium text-danger")}>{card.days} {card.days === 1 ? "day" : "days"}</dd></div>
                    <div><dt className="text-ink-3">Expected close</dt><dd className="mt-1 text-ink num">{fmtDate(card.close)}</dd></div>
                    {card.next && <div><dt className="text-ink-3">Next step</dt><dd className={cn("mt-1 num", card.nextOverdue ? "font-medium text-danger" : "text-ink")}>{fmtDate(card.next)}{card.nextOverdue ? " (overdue)" : ""}</dd></div>}
                  </div>
                  {!masked && card.contact && <div><dt className="text-ink-3">Contact</dt><dd className="mt-1 text-ink">{card.contact}</dd></div>}
                  <div><dt className="text-ink-3">Details</dt><dd className="mt-1 text-ink">{card.stayLine ?? pl.seatsLine(card.seats, card.plan)}</dd></div>
                </dl>
                <div className="grid gap-2 border-t border-line p-4">
                  {nextKey && canMove && <Button variant="primary" size="lg" onClick={() => { request(card, nextKey as DealStage); setPanel(null); }}>Move to {DEAL_STAGE_LABEL[nextKey]}</Button>}
                  {!masked && <Link href={`/leads/${card.leadId}`} className="inline-flex h-11 items-center justify-center rounded-[12px] border border-line text-[14px] font-medium text-ink hover:bg-paper-2">Open lead and log activity</Link>}
                </div>
              </motion.aside>
            </>
          );
        })()}
      </AnimatePresence>
      <Dialog open={dlg?.kind === "won"} onOpenChange={(o) => !o && setDlg(null)}>
        {dlg?.kind === "won" && (
          <DialogContent title={pl.wonTitle(dlg.card.firm)} description={pl.wonDesc}>
            <form className="space-y-3" onSubmit={(e) => {
              e.preventDefault(); const f = new FormData(e.currentTarget);
              const won = { plan: String(f.get("plan")), seats: Number(f.get("seats")), value: Number(f.get("value")), start: String(f.get("start")) };
              if (!won.seats || won.seats < 1 || !won.value || won.value <= 0 || !won.start) { setErr(pl.wonErr); return; }
              const card = dlg.card, to = dlg.to; setDlg(null); commit(card, to, { won });
            }}>
              <div className="grid grid-cols-2 gap-3">
                <label className="block"><span className="mb-1 block text-[12px] font-medium text-ink-2">{pl.plan}</span>
                  <Select name="plan" className={field} defaultValue={PLANS.includes(dlg.card.plan) ? dlg.card.plan : PLANS[0]} options={PLANS.map((p) => ({ value: p, label: p }))} /></label>
                <label className="block"><span className="mb-1 block text-[12px] font-medium text-ink-2">{pl.seats}</span>
                  <Input name="seats" type="number" min={1} max={500} required defaultValue={dlg.card.seats} className={field} /></label>
                <label className="block"><span className="mb-1 block text-[12px] font-medium text-ink-2">{pl.value}</span>
                  <Input name="value" type="number" min={1} step={100} required defaultValue={dlg.card.value} className={cn(field, "num")} /></label>
                <label className="block"><span className="mb-1 block text-[12px] font-medium text-ink-2">{pl.start}</span>
                  <Input name="start" type="date" required defaultValue={today} className={field} /></label>
              </div>
              <p className="text-[12px] text-ink-3">{pl.wonNote(tenantName)}</p>
              {err && <p role="alert" className="text-[12px] text-danger">{err}</p>}
              <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setDlg(null)}>Cancel</Button><Button type="submit" variant="primary" disabled={pending}>{pl.wonBtn}</Button></div>
            </form>
          </DialogContent>
        )}
      </Dialog>
      <Dialog open={dlg?.kind === "lost"} onOpenChange={(o) => !o && setDlg(null)}>
        {dlg?.kind === "lost" && (
          <DialogContent title={pl.lostTitle(dlg.card.firm)} description={pl.lostDesc}>
            <form className="space-y-3" onSubmit={(e) => {
              e.preventDefault(); const f = new FormData(e.currentTarget);
              const reason = String(f.get("reason") ?? ""); if (!reason) { setErr("Pick a reason."); return; }
              const card = dlg.card, to = dlg.to; setDlg(null); commit(card, to, { lost: { reason, competitor: String(f.get("competitor") ?? "") } });
            }}>
              <fieldset className="grid grid-cols-2 gap-2">
                <legend className="mb-1 text-[12px] font-medium text-ink-2">Reason</legend>
                {LOST_REASONS.map((r) => (
                  <label key={r.key} className="flex min-h-11 items-center gap-2 rounded-sm border border-line px-2.5 text-[13px] has-[:checked]:border-accent has-[:checked]:bg-accent-soft/50">
                    <input type="radio" name="reason" value={r.key} required className="accent-[var(--accent)]" />{r.label}
                  </label>
                ))}
              </fieldset>
              <label className="block"><span className="mb-1 block text-[12px] font-medium text-ink-2">Competitor (optional)</span>
                <Input name="competitor" className={field} placeholder={pl.compPh} maxLength={60} /></label>
              {err && <p role="alert" className="text-[12px] text-danger">{err}</p>}
              <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setDlg(null)}>Cancel</Button><Button type="submit" variant="danger" disabled={pending}>Mark Lost</Button></div>
            </form>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
