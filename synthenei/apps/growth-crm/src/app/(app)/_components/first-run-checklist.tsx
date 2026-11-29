"use client";
// Dismissible first-run checklist on Home (AUD-133). Step state comes from the server (real data); only the dismissal is
// remembered here, per workspace in this browser. A dismissed list comes back as a one-line link so it is never lost.
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Check, Circle, X } from "lucide-react";
import type { Step, StepId } from "../_lib/first-run";

export interface ChecklistCopy {
  title: string; sub: string; dismiss: string; show: string; done: string; todo: string; open: string; progress: string;
  steps: Record<StepId, { title: string; body: string; cta: string }>;
}

const KEY = (ws: string) => `gcrm.firstrun.dismissed.${ws}`;

export function FirstRunChecklist({ ws, steps, copy }: { ws: string; steps: Step[]; copy: ChecklistCopy }) {
  const [dismissed, setDismissed] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => { try { setDismissed(localStorage.getItem(KEY(ws)) === "1"); } catch { /* storage blocked: stays open */ } setReady(true); }, [ws]);
  const set = (v: boolean) => { setDismissed(v); try { if (v) localStorage.setItem(KEY(ws), "1"); else localStorage.removeItem(KEY(ws)); } catch { /* ignore */ } };
  const actionable = steps.filter((s) => !s.info);
  const doneN = actionable.filter((s) => s.done).length;

  if (ready && dismissed) {
    return <div className="text-[12px] text-ink-3"><button type="button" onClick={() => set(false)} className="font-medium text-accent hover:underline">{copy.show}</button></div>;
  }
  return (
    <section aria-labelledby="firstrun-title" data-zone="first-run" className="rounded-control border border-line-strong bg-surface p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="firstrun-title" className="text-[15px] font-bold tracking-[-0.015em] text-ink">{copy.title}</h2>
          <p className="mt-0.5 text-[12px] leading-4 text-ink-3">{copy.sub} <span className="num">{copy.progress.replace("{done}", String(doneN)).replace("{total}", String(actionable.length))}</span></p>
        </div>
        <button type="button" onClick={() => set(true)} aria-label={copy.dismiss} title={copy.dismiss} className="grid size-8 shrink-0 place-items-center rounded-sm text-ink-3 outline-none hover:bg-paper-2 hover:text-ink focus-visible:ring-2 focus-visible:ring-ring"><X className="size-4" aria-hidden /></button>
      </div>
      <ol className="mt-4 grid gap-3 md:grid-cols-2">
        {steps.map((s) => {
          const c = copy.steps[s.id];
          return (
            <li key={s.id} className="flex gap-3 rounded-sm border border-line p-3">
              {s.info ? <Circle className="mt-0.5 size-4 shrink-0 text-ink-3" aria-hidden /> : s.done ? <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden /> : <Circle className="mt-0.5 size-4 shrink-0 text-ink-3" aria-hidden />}
              <div className="min-w-0">
                <h3 className="text-[13px] font-semibold text-ink">{c.title}{!s.info && <span className="sr-only">: {s.done ? copy.done : copy.todo}</span>}</h3>
                <p className="mt-0.5 text-[12px] leading-4 text-ink-2">{c.body}</p>
                {!s.done && s.href && <Link href={s.href} className="mt-1.5 inline-flex min-h-8 items-center gap-1 text-[13px] font-medium text-accent hover:underline">{c.cta}<ArrowRight className="size-3.5" aria-hidden /></Link>}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
