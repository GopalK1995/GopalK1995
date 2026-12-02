"use client";
// AUD-106: recharts is about 130 KB gzip and only needed once a chart paints, so every recharts-backed chart is loaded on the
// client with next/dynamic. Same names and props as the originals: import from here in pages, not from the chart files.
// The placeholder keeps roughly the chart's footprint so the layout does not jump. (Funnel, ShareBars, Sparkline and TargetBar use no recharts.)
import dynamic from "next/dynamic";

const Placeholder = () => <div aria-hidden className="min-h-[200px] w-full animate-pulse motion-reduce:animate-none rounded-sm bg-paper-2" />;

export const Columns = dynamic(() => import("./columns").then((m) => m.Columns), { ssr: false, loading: Placeholder });
export const HBar = dynamic(() => import("./hbar").then((m) => m.HBar), { ssr: false, loading: Placeholder });
export const SpendScatter = dynamic(() => import("./spend-scatter").then((m) => m.SpendScatter), { ssr: false, loading: Placeholder });
export const LineTrend =dynamic(() => import("./line-trend").then((m) => m.LineTrend), { ssr: false, loading: Placeholder });
export const MonthRuler = dynamic(() => import("./month-ruler").then((m) => m.MonthRuler), { ssr: false, loading: Placeholder });
export const PairedTrend = dynamic(() => import("./paired-trend").then((m) => m.PairedTrend), { ssr: false, loading: Placeholder });
export const GroupedBars = dynamic(() => import("./grouped-bars").then((m) => m.GroupedBars), { ssr: false, loading: Placeholder });
