"use client";
// Dismissible first-run checklist on Home (AUD-133). Step state comes from the server (real data); only the dismissal is
// remembered here, per workspace in this browser. A dismissed list comes back as a one-line link so it is never lost.
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Check, ChevronDown, ChevronUp, Circle, X } from "lucide-react";
import type { Step, StepId } from "../_lib/first-run";

export interface ChecklistCopy {
  title: string; sub: string; dismiss: string; show: string; done: string; todo: string; open: string; progress: string;
  steps: Record<StepId, { title: string; body: string; cta: string }>;
  /** Small help text under the list (not a step). */
  hint: string; hintLabel: string; collapse: string; expand: string;
}

const KEY = (ws: string) => `gcrm.firstrun.dismissed.${ws}`;
const COLLAPSE_KEY = (ws: string) => `gcrm.firstrun.collapsed.${ws}`;

export function FirstRunChecklist({ ws, steps, copy }: { ws: string; steps: Step[]; copy: ChecklistCopy }) {
  const [dismissed, setDismissed] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean | null>(null); // null = no saved choice: compact once 2+ steps are done
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try { setDismissed(localStorage.getItem(KEY(ws)) === "1"); const c = localStorage.getItem(COLLAPSE_KEY(ws)); setCollapsed(c === "1" ? true : c === "0" ? false : null); } catch { /* storage blocked: stays open */ }
    setReady(true);
  }, [ws]);
  const set = (v: boolean) => { setDismissed(v); try { if (v) localStorage.setItem(KEY(ws), "1"); else localStorage.removeItem(KEY(ws)); } catch { /* ignore */ } };
  const doneN = steps.filter((s) => s.done).length;
  const compact = collapsed ?? doneN >= 2;
  const toggle = () => { setCollapsed(!compact); try { localStorage.setItem(COLLAPSE_KEY(ws), compact ? "0" : "1"); } catch { /* ignore */ } };

  if (ready && dismissed) {
    return <div className="text-[12px] text-ink-3"><button type="button" onClick={() => set(false)} className="font-medium text-accent hover:underline">{copy.show}</button></div>;
  }
  const progress = copy.progress.replace("{done}", String(doneN)).replace("{total}", String(steps.length));
  const Chev = compact ? ChevronDown : ChevronUp;
  return (
    <section aria-labelledby="firstrun-title" data-zone="first-run" data-compact={compact || undefined} className={compact ? "rounded-control border border-line-strong bg-surface px-4 py-2.5" : "rounded-control border border-line-strong bg-surface p-5 sm:p-6"}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="firstrun-title" className="text-[15px] font-bold tracking-[-0.015em] text-ink">{copy.title} <span className="num ms-1 text-[12px] font-normal text-ink-3">{progress}</span></h2>
          {!compact && <p className="mt-0.5 text-[12px] leading-4 text-ink-3">{copy.sub}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button type="button" onClick={toggle} aria-expanded={!compact} aria-label={compact ? copy.expand : copy.collapse} title={compact ? copy.expand : copy.collapse} className="grid size-8 place-items-center rounded-sm text-ink-3 outline-none hover:bg-paper-2 hover:text-ink focus-visible:ring-2 focus-visible:ring-ring"><Chev className="size-4" aria-hidden /></button>
          <button type="button" onClick={() => set(true)} aria-label={copy.dismiss} title={copy.dismiss} className="grid size-8 place-items-center rounded-sm text-ink-3 outline-none hover:bg-paper-2 hover:text-ink focus-visible:ring-2 focus-visible:ring-ring"><X className="size-4" aria-hidden /></button>
        </div>
      </div>
      {!compact && (
        <>
          <ol className="mt-4 grid gap-3 md:grid-cols-2">
            {steps.map((s) => {
              const c = copy.steps[s.id];
              return (
                <li key={s.id} className="flex gap-3 rounded-sm border border-line p-3">
                  {s.done ? <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden /> : <Circle className="mt-0.5 size-4 shrink-0 text-ink-3" aria-hidden />}
                  <div className="min-w-0">
                    <h3 className="text-[13px] font-semibold text-ink">{c.title}<span className="sr-only">: {s.done ? copy.done : copy.todo}</span></h3>
                    <p className="mt-0.5 text-[12px] leading-4 text-ink-2">{c.body}</p>
                    <Link href={s.href} className="mt-1.5 inline-flex min-h-8 items-center gap-1 text-[13px] font-medium text-accent hover:underline">{s.done ? copy.open : c.cta}<ArrowRight className="size-3.5" aria-hidden /></Link>
                  </div>
                </li>
              );
            })}
          </ol>
          <p className="mt-3 text-[12px] leading-4 text-ink-3" data-testid="pace-hint"><span className="font-medium text-ink-2">{copy.hintLabel}.</span> {copy.hint}</p>
        </>
      )}
    </section>
  );
}
