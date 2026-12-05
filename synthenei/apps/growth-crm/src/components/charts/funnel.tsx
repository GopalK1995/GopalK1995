"use client";
import type { ReactNode } from "react";
import { num, pct } from "@/lib/format";
import { cn } from "@/lib/utils";
import { SmallSample } from "@/components/ui/misc";
import { useVocab } from "@/components/shell/providers";
import { localize } from "@/lib/vertical";

/** Bar width in percent of the first step. Linear on purpose (AUD-195, VIZ-007): a sqrt scale made 8 of 63 look like 36%.
 *  A non-zero step keeps a 1.5% sliver so it stays visible; zero or missing draws nothing. */
export function funnelWidth(n: number, max: number): number {
  if (!Number.isFinite(n) || n <= 0 || !Number.isFinite(max) || max <= 0) return 0;
  return Math.min(100, Math.max(1.5, (n / max) * 100));
}

/** Horizontal funnel: bar width = share of step 1, step conversion beside each bar; biggest drop flagged. */
const DEFAULT_NOTE = "Grey steps are consented web visitors (under-count vs GA4). Right column: conversion from the previous step; the biggest drop after lead capture is bold with a down arrow.";
/** mutedSteps: how many leading steps render grey (pre-lead). note: footer text; null hides it. */
export function Funnel({ steps, className, lowN = 20, mutedSteps = 3, note: noteProp, rateHeading, stepHeading, wrapLabels = false, highlightDrops = false }: {
  steps: { key: string; label: string; n: number; step: number; cum: number }[]; className?: string; lowN?: number; mutedSteps?: number; note?: ReactNode | null;
  /** Visible heading over the right column (UX2-06). Absent: no heading row, as before. */
  rateHeading?: string; stepHeading?: string;
  /** Let long step names wrap onto a second line instead of truncating. Every label carries a title tooltip either way. */
  wrapLabels?: boolean;
  /** Flag every step that lost people (arrow + weight); steps that kept everyone read as quiet. Default flags only the single biggest drop. */
  highlightDrops?: boolean;
}) {
  const vv = useVocab();
  const note = noteProp === undefined ? localize(vv, DEFAULT_NOTE) : noteProp;
  const max = steps[0]?.n || 1;
  const drops = steps.slice(1).map((s, i) => ({ i: i + 1, drop: 1 - s.step }));
  const worst = drops.filter((d) => d.i >= mutedSteps).sort((a, b) => b.drop - a.drop)[0]?.i;
  // Only a step whose previous step had people can "lose" them (0 of 0 is not a drop).
  const lost = (i: number) => highlightDrops ? i > 0 && steps[i - 1].n > 0 && steps[i].n < steps[i - 1].n : worst === i;
  const list = (
    <ol className={cn("space-y-1.5", className)}>
      {steps.map((s, i) => {
        const w = funnelWidth(s.n, max);
        return (
          <li key={s.key} className="grid grid-cols-[minmax(104px,132px)_1fr_auto] items-center gap-3">
            <span title={s.label} className={cn("text-[12px] text-ink-2", wrapLabels ? "break-words leading-4" : "truncate")}>{s.label}</span>
            <div className="relative h-6 rounded-[4px] bg-paper-2">
              <div className={cn("grow-x motion-reduce:animate-none absolute inset-y-0 start-0 rounded-[4px]", i < mutedSteps ? "bg-chart-muted" : "bg-accent")} style={{ width: `${w}%`, animationDelay: `${i * 30}ms` }} />
              <span className="absolute inset-y-0 flex items-center text-[12px] font-semibold num text-ink" style={w > 30 ? { left: 8, color: i >= mutedSteps ? "var(--accent-ink)" : "var(--ink)" } : { left: `calc(${w}% + 6px)` }}>{num(s.n)}</span>
            </div>
            <span className={cn(rateHeading ? "w-[104px]" : "w-[88px]", "text-end text-[12px] num", lost(i) ? "font-semibold text-ink" : highlightDrops && i > 0 ? "text-ink-3/70" : "text-ink-3")}>
              {lost(i) && <><span aria-hidden className="me-1 text-warn">▼</span><span className="sr-only">{highlightDrops ? "Lost people: " : "Biggest drop: "}</span></>}{i === 0 ? (rateHeading ? <span title="First step: nothing to compare with" aria-label="not applicable">{"—"}</span> : "n/a") : pct(s.step, 1)}{i > 0 && s.n < lowN && i >= mutedSteps ? <SmallSample className="ms-1" threshold={lowN} /> : null}
            </span>
          </li>
        );
      })}
      {note !== null && <li className="pt-1 text-12 text-ink-3">{note}</li>}
    </ol>
  );
  if (!rateHeading) return list;
  return (
    <div>
      <div aria-hidden className="mb-1 grid grid-cols-[minmax(104px,132px)_1fr_auto] gap-3 text-[12px] font-medium text-ink-3">
        <span>{stepHeading ?? ""}</span><span />
        <span className="w-[104px] whitespace-nowrap text-end">{rateHeading}</span>
      </div>
      {list}
    </div>
  );
}
