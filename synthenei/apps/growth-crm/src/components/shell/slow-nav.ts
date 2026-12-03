"use client";
// Times link clicks and form posts to the next URL change. Reports only the slow ones (see lib/obs/client-report).
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { SLOW_MS, STALL_MS, sendReport, slowest, type ResourceTiming } from "@/lib/obs/client-report";

interface Pending { at: number; from: string; to: string; hidden: boolean; timer: number }

export function useSlowNavReport(): void {
  const path = usePathname();
  const pending = useRef<Pending | null>(null);
  const finish = useRef((to: string, stalled: boolean) => {
    const p = pending.current;
    if (!p) return;
    pending.current = null;
    window.clearTimeout(p.timer);
    const ms = performance.now() - p.at;
    if (ms < SLOW_MS) return;
    const entries = performance.getEntriesByType("resource") as unknown as ResourceTiming[];
    sendReport({ t: "nav", from: p.from, to, ms, stalled, hidden: p.hidden, requests: entries.filter((e) => e.startTime >= p.at).length, slowest: slowest(entries, p.at) });
  });

  useEffect(() => {
    const start = (to: string) => {
      if (pending.current) window.clearTimeout(pending.current.timer);
      performance.setResourceTimingBufferSize?.(600);
      performance.clearResourceTimings?.();
      pending.current = { at: performance.now(), from: location.pathname, to, hidden: document.hidden, timer: to === "(form)" ? 0 : window.setTimeout(() => finish.current(to, true), STALL_MS) };
    };
    const click = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download") || a.origin !== location.origin || a.pathname === location.pathname) return;
      start(a.pathname);
    };
    // Sign-in and set-password submit a form and then move to another page. A form that stays on its page is never reported.
    const submit = () => { if (location.pathname.startsWith("/auth/") || location.pathname === "/login") start("(form)"); };
    const hide = () => { if (document.hidden && pending.current) pending.current.hidden = true; };
    document.addEventListener("click", click, true);
    document.addEventListener("submit", submit, true);
    document.addEventListener("visibilitychange", hide);
    return () => { document.removeEventListener("click", click, true); document.removeEventListener("submit", submit, true); document.removeEventListener("visibilitychange", hide); };
  }, []);

  // Any URL change ends the measurement. A refused form stays on its page and is never reported.
  useEffect(() => {
    if (pending.current && path !== pending.current.from) finish.current(path, false);
  }, [path]);
}
