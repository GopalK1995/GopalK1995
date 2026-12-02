"use client";
import { useReducedMotion } from "motion/react";
import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Marker, type MarkerShape } from "./marker";

/** Fixed categorical order (validated; see tokens.css). Assign by entity, never by rank. */
export const SERIES = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"] as const;
export const OTHER = "var(--chart-other)";
export const ANIM_MS = 280;
export function useChartAnim() {
  const reduce = useReducedMotion();
  return { isAnimationActive: !reduce, animationDuration: ANIM_MS, animationEasing: "ease-out" as const };
}
export const axisProps = { tickLine: false, axisLine: false, tick: { fontSize: 12, fill: "var(--ink-3)" } } as const;

type Row = { name: ReactNode; value: ReactNode; color?: string; dash?: boolean };
export function TooltipBox({ title, rows }: { title?: ReactNode; rows: Row[] }) {
  return (
    <div className="min-w-36 rounded-sm border border-line bg-surface px-3 py-2 text-[12px] shadow-pop">
      {title && <div className="mb-1.5 font-medium text-ink">{title}</div>}
      <div className="space-y-1">
        {rows.map((r, i) => (
          <div key={i} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-ink-2">
              {r.color && <span className={cn("inline-block h-2 w-2 rounded-[2px]", r.dash && "h-0.5 w-3 rounded-none")} style={{ background: r.color }} />}
              {r.name}
            </span>
            <span className="font-medium text-ink num">{r.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Legend({ items, className }: { items: { label: string; color: string; shape?: "dot" | "line" | "dash"; /** Non-colour cue (WCAG 1.4.1): a fixed shape beside the swatch. */ marker?: MarkerShape }[]; className?: string }) {
  return (
    <ul className={cn("flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-ink-2", className)}>
      {items.map((it) => (
        <li key={it.label} className="flex items-center gap-1.5">
          {it.marker ? <Marker shape={it.marker} color={it.color} /> : it.shape === "line" || it.shape === "dash" ? (
            <svg width="14" height="8" aria-hidden><line x1="0" x2="14" y1="4" y2="4" stroke={it.color} strokeWidth="2" strokeDasharray={it.shape === "dash" ? "3 2" : undefined} /></svg>
          ) : <span className="inline-block size-2.5 rounded-[2px]" style={{ background: it.color }} aria-hidden />}
          {it.label}
        </li>
      ))}
    </ul>
  );
}

/**
 * Wrapper that gives every chart an accessible name and a fixed height (no layout shift).
 * AUD-193 (A11Y-017, VIZ-010): a named <figure>, not role="img" (role=img hides the interactive svg and its keyboard tooltips), and
 * the Recharts surface (role="application") is given the same name once it mounts. The text alternative is the generated summary
 * and table view of the surrounding <Chart>.
 */
export function ChartFrame({ label, height, children, className }: { label: string; height: number; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const name = () => root.querySelectorAll("svg.recharts-surface").forEach((svg) => { if (svg.getAttribute("aria-label") !== label) svg.setAttribute("aria-label", label); });
    name();
    const mo = new MutationObserver(name);
    mo.observe(root, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, [label]);
  // overflow-x: clip keeps the (hidden) Recharts tooltip wrapper from widening the page on phones, without
  // creating a scroll container.
  return <figure ref={ref} aria-label={label} className={cn("w-full min-w-0 [overflow-x:clip]", className)} style={{ height }}>{children}</figure>;
}

import { fmtFor, type FormatLocale } from "@/lib/format";
import { useFormatLocale } from "@/lib/use-formatters";
/** Format keys (functions cannot cross the server/client boundary, so charts take a key). */
export type Fmt = "num" | "numCompact" | "inr" | "inrCompact" | "pct" | "pct0" | "score";
const SCORE = (n: number) => (Number.isFinite(n) && n !== null ? `${Math.round(n)}` : "No data");
/** Formatter set for a locale. */
export const fmtFns = (locale: FormatLocale = "en"): Record<Fmt, (n: number) => string> => {
  const f = fmtFor(locale);
  return { num: f.number, numCompact: f.numberCompact, inr: f.inr, inrCompact: f.inrCompact, pct: (n) => f.percent(n, 1), pct0: (n) => f.percent(n, 0), score: SCORE };
};
/** English set (tests, non-React callers). Components use useFmt(). */
export const FMT: Record<Fmt, (n: number) => string> = fmtFns("en");
/** The formatter for a format key, in the active locale. */
export function useFmt(key: Fmt): (n: number) => string { return fmtFns(useFormatLocale())[key]; }
