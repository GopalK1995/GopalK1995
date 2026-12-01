"use client";
// AUD-106: cmdk, the palette UI and its icons load after first paint (idle) or on the first request to open it, whichever is first.
// A Cmd/Ctrl+K or "/" pressed before the chunk arrives is remembered and opens the palette as soon as it mounts.
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { OPEN_PALETTE_EVENT, openCommandPalette, paletteChordAllowed } from "./shortcuts";

let pendingOpen = false;

const Palette = dynamic(
  () => import("./command-palette").then((m) => {
    const Real = m.CommandPalette;
    return function PaletteOnMount() {
      // Child effects (the palette's own listeners) run before this one, so the event below is heard.
      useEffect(() => { if (pendingOpen) { pendingOpen = false; openCommandPalette(); } }, []);
      return <Real />;
    };
  }),
  { ssr: false },
);

export function LazyCommandPalette() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (on) return;
    const load = () => setOn(true);
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "k" && paletteChordAllowed(e, false)) { e.preventDefault(); pendingOpen = true; load(); }
    };
    const open = () => { pendingOpen = true; load(); };
    window.addEventListener("keydown", key); window.addEventListener(OPEN_PALETTE_EVENT, open);
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (h: number) => void };
    const idle = w.requestIdleCallback ? w.requestIdleCallback(load, { timeout: 4000 }) : window.setTimeout(load, 2500);
    return () => {
      window.removeEventListener("keydown", key); window.removeEventListener(OPEN_PALETTE_EVENT, open);
      if (w.cancelIdleCallback) w.cancelIdleCallback(idle); else window.clearTimeout(idle);
    };
  }, [on]);
  return on ? <Palette /> : null;
}
