import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { EmptyState } from "./states";

export function PageHeader({ title, sub, actions, eyebrow, children }: { title: ReactNode; sub?: ReactNode; actions?: ReactNode; eyebrow?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
          <h1 className="text-[18px] font-semibold leading-6 tracking-[-0.01em] text-ink">{title}</h1>
          {eyebrow && eyebrow !== title && <div className="text-[13px] font-medium text-ink-3">{eyebrow}</div>}
        </div>
        {sub && <p className="sr-only">{sub}</p>}
        {children}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function ScoreChip({ score, className }: { score: number; className?: string }) {
  const band = score >= 70 ? "hot" : score >= 40 ? "warm" : "cool"; // bands per spec M51: 0–39 / 40–69 / 70–100
  return (
    <span className={cn("inline-flex h-5 min-w-9 items-center justify-center gap-1 rounded-chip px-1.5 text-12 font-semibold num ring-1 ring-inset",
      band === "hot" ? "bg-accent text-accent-ink ring-accent" : band === "warm" ? "bg-accent-soft text-accent-strong ring-accent/25" : "bg-paper-2 text-ink-3 ring-line", className)}
      title={`Lead score ${score} / 100 (${band})`}>
      {score}
    </span>
  );
}

/** Thin horizontal meter, used inside table cells and lists. */
export function Meter({ value, max = 1, className, tone = "accent" }: { value: number; max?: number; className?: string; tone?: "accent" | "warn" | "danger" | "success" | "navy" }) {
  const w = Math.max(0, Math.min(1, value / max)) * 100;
  const c = { accent: "bg-accent", warn: "bg-warn", danger: "bg-danger", success: "bg-success", navy: "bg-navy-700" }[tone];
  return <div className={cn("h-1.5 w-full overflow-hidden rounded-bar bg-paper-2", className)}><div className={cn("h-full rounded-bar", c)} style={{ width: `${w}%` }} /></div>;
}

export function Dl({ items, className }: { items: [ReactNode, ReactNode][]; className?: string }) {
  return (
    <dl className={cn("grid grid-cols-[minmax(96px,auto)_1fr] gap-x-4 gap-y-2 text-[13px]", className)}>
      {items.map(([k, v], i) => (<div key={i} className="contents"><dt className="text-ink-3">{k}</dt><dd className="min-w-0 text-ink">{v}</dd></div>))}
    </dl>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <EmptyState variant="inline" icon={false} title={title} body={children} />;
}

export const th = "h-9 px-3 text-start text-12 font-medium uppercase tracking-[0.05em] text-ink-3 whitespace-nowrap";
export const thNum = th + " text-end";
export const td = "h-9 px-3 text-12 text-ink whitespace-nowrap";
export const tdNum = td + " text-end num";
export function Table({ children, className, minWidth = 720 }: { children: ReactNode; className?: string; minWidth?: number }) {
  return (
    <div className={cn("scrollbar-thin relative overflow-x-auto", className)}>
      <table className="w-full border-collapse" style={{ minWidth }}>{children}</table>
    </div>
  );
}

/** Plain-words replacement for the old "low n" tag: the figure rests on too few records to trust. */
export function SmallSample({ className, threshold = 20 }: { className?: string; threshold?: number }) {
  return <span className={cn("text-12 text-ink-3", className)} title={`Based on fewer than ${threshold} records, so read it with care.`}>Small sample</span>;
}
