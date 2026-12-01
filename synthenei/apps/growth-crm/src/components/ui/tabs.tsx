"use client";
// The one tabs implementation (WAI-ARIA Authoring Practices, tabs with automatic activation).
//  - TabList: controlled tablist with roving tabindex; arrows, Home and End move focus and select. Only the selected tab
//    carries aria-controls (panels are lazy, so the other panels are not in the DOM and an id reference would dangle).
//  - Tabs: TabList plus lazy tabpanels, for content that lives in the tab definition.
//  - UrlTabs: TabList whose selection is a search param (/settings?tab=users); the caller renders the one tabpanel.
//  - Segmented: radiogroup toggle (not tabs: it switches a value, it does not reveal a panel).
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { m as motion, useReducedMotion } from "motion/react";
import { useId, useRef, useState, useTransition, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { EASE } from "./motion";
import { rovingTarget } from "./roving";

export type TabItem<V extends string = string> = { value: V; label: ReactNode };

const UNDERLINE_LIST = "scrollbar-thin -mx-4 mb-5 flex gap-1 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:px-0";
const underlineTab = (on: boolean) => cn("relative h-10 shrink-0 px-3 text-[13px] font-medium focus-ring-inset transition-colors hover:text-ink focus-visible:rounded-sm", on ? "text-ink" : "text-ink-3");

/** Tab name with a count that is real text for assistive tech (not an aria-label on a role-less span). */
export function TabCount({ label, count }: { label: ReactNode; count: number }) {
  return <>{label}<span className="num text-[12px] opacity-75" aria-hidden>{count}</span><span className="sr-only">{`, ${count}`}</span></>;
}

/**
 * Controlled tablist. variant "underline" is the standard look (animated underline); variant "plain" leaves the look to the
 * caller through `className` (the list) and `tabClass` (each tab). Tab ids are `${idPrefix}-${value}`; `panelId` names the
 * panel the selected tab controls (a string for one shared panel, or a function of the value).
 */
export function TabList<V extends string>({ label, tabs, value, onChange, panelId, idPrefix = "tab", variant = "underline", className, tabClass }: {
  label: string; tabs: TabItem<V>[]; value: V; onChange: (v: V) => void; panelId?: string | ((v: V) => string); idPrefix?: string;
  variant?: "underline" | "plain"; className?: string; tabClass?: (on: boolean, t: TabItem<V>) => string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const indicator = useId();
  const reduce = useReducedMotion();
  const underline = variant === "underline";
  return (
    <div role="tablist" aria-label={label} className={cn(underline && UNDERLINE_LIST, className)}>
      {tabs.map((t, i) => {
        const on = t.value === value;
        const controls = on && panelId ? (typeof panelId === "function" ? panelId(t.value) : panelId) : undefined;
        return (
          <button key={t.value} type="button" role="tab" id={`${idPrefix}-${t.value}`} aria-selected={on} aria-controls={controls} tabIndex={on ? 0 : -1}
            onClick={() => onChange(t.value)}
            onKeyDown={(e) => { const j = rovingTarget(e.key, i, tabs.length); if (j < 0) return; e.preventDefault(); onChange(tabs[j].value); refs.current[j]?.focus(); }}
            ref={(el) => { refs.current[i] = el; if (el && on) el.scrollIntoView?.({ block: "nearest", inline: "nearest" }); }}
            className={tabClass ? tabClass(on, t) : underlineTab(on)}>
            {t.label}
            {underline && on && <motion.span layoutId={`tab-${indicator}`} className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-accent" transition={reduce ? { duration: 0 } : { duration: 0.2, ease: EASE }} />}
          </button>
        );
      })}
    </div>
  );
}

/** Tabs with lazy panels (only the selected panel is rendered). Uncontrolled via defaultValue, or controlled via value. */
export function Tabs({ tabs, defaultValue, value, className, onChange, label = "Sections" }: { tabs: { value: string; label: ReactNode; content: ReactNode }[]; defaultValue?: string; value?: string; className?: string; onChange?: (v: string) => void; label?: string }) {
  const [inner, setInner] = useState(defaultValue ?? tabs[0].value);
  const id = useId();
  const active = tabs.find((t) => t.value === (value ?? inner)) ?? tabs[0];
  return (
    <div className={className}>
      <TabList label={label} tabs={tabs} value={active.value} onChange={(v) => { setInner(v); onChange?.(v); }} idPrefix={`${id}-tab`} panelId={(v) => `${id}-panel-${v}`} />
      <div role="tabpanel" id={`${id}-panel-${active.value}`} aria-labelledby={`${id}-tab-${active.value}`} tabIndex={0} className="focus-ring">{active.content}</div>
    </div>
  );
}

/**
 * URL-addressed tabs (/settings?tab=users): the selection is the search param, so reload, back and shared links keep it.
 * The caller renders the single tabpanel with id `${panelPrefix}-${current}` and aria-labelledby `${idPrefix}-${current}`.
 * `resetParams` are search params that belong to the previous tab and are dropped on change.
 */
export function UrlTabs({ label, tabs, current, param = "tab", idPrefix = "tab", panelPrefix = "panel", resetParams = [], className }: {
  label: string; tabs: TabItem[]; current: string; param?: string; idPrefix?: string; panelPrefix?: string; resetParams?: string[]; className?: string;
}) {
  const router = useRouter(), path = usePathname(), sp = useSearchParams();
  const [pending, start] = useTransition();
  const go = (v: string) => {
    const n = new URLSearchParams(sp.toString());
    for (const k of resetParams) n.delete(k);
    n.set(param, v);
    start(() => router.replace(`${path}?${n}`, { scroll: false }));
  };
  return <TabList label={label} tabs={tabs} value={current} onChange={go} idPrefix={idPrefix} panelId={(v) => `${panelPrefix}-${v}`} className={cn("mb-6", pending && "opacity-80", className)} />;
}

/** Segmented control for toggles like first/last touch. WAI-ARIA radiogroup: one tab stop, arrow keys move and select. */
export function Segmented<T extends string>({ options, value, onChange, label }: { options: { value: T; label: string; lang?: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const sel = options.findIndex((o) => o.value === value);
  const onKey = (e: React.KeyboardEvent, i: number) => {
    const j = rovingTarget(e.key, i, options.length);
    if (j < 0) return;
    e.preventDefault();
    refs.current[j]?.focus();
    onChange(options[j].value);
  };
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex h-8 items-center rounded-sm border border-line-strong bg-paper-2 p-0.5">
      {options.map((o, i) => (
        <button key={o.value} ref={(el) => { refs.current[i] = el; }} type="button" role="radio" lang={o.lang} aria-checked={value === o.value} tabIndex={value === o.value || (sel < 0 && i === 0) ? 0 : -1}
          onClick={() => onChange(o.value)} onKeyDown={(e) => onKey(e, i)}
          className={cn("h-full rounded-[4px] px-2.5 text-[12px] font-medium focus-ring-inset transition-colors", value === o.value ? "bg-surface text-ink shadow-1" : "text-ink-3 hover:text-ink")}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
