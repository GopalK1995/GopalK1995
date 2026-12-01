import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Clock, Inbox, XCircle, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The one empty state (AUD-079). "block" is the roomy default for a whole panel or page; "inline" is the compact centred
 * placeholder for a list, column or table body. Say what will appear here and offer the next step; never describe internal work.
 */
export function EmptyState({ title, body, action, icon: Icon = Inbox, variant = "block", className, ...rest }: {
  title: string; body?: ReactNode; action?: ReactNode; icon?: LucideIcon | false; variant?: "block" | "inline"; className?: string; "data-cy"?: string; "data-testid"?: string;
}) {
  const inline = variant === "inline";
  return (
    <div role="status" {...rest} className={cn(inline ? "flex flex-col items-center gap-1 rounded-control border border-dashed border-line-strong px-4 py-6 text-center" : "zone-decision flex flex-col items-start gap-1 rounded-control border border-dashed border-line-strong", className)}>
      {Icon && <Icon className={cn("size-4 text-ink-3", inline ? "mb-0.5" : "mb-1")} strokeWidth={1.75} aria-hidden />}
      <p className={inline ? "text-[13px] font-medium text-ink" : "text-15 font-bold tracking-[-0.015em] text-ink"}>{title}</p>
      {body && <p className={inline ? "max-w-prose text-[12px] text-ink-3" : "max-w-prose text-13 text-ink-2"}>{body}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

/** Names the failing source, says what happened, offers retry. */
export function ErrorState({ source, message, retry, className }: { source: string; message: string; retry?: ReactNode; className?: string }) {
  return (
    <div role="alert" className={cn("zone-decision state-danger flex flex-col items-start gap-1 rounded-control border", className)}>
      <AlertTriangle className="mb-1 size-4" strokeWidth={1.75} aria-hidden />
      <p className="text-15 font-bold tracking-[-0.015em] text-ink">Could not load {source}</p>
      <p className="max-w-prose text-13 text-ink-2">{message}</p>
      {retry && <div className="mt-3">{retry}</div>}
    </div>
  );
}

export type PartialItem = { label: string; status: "ok" | "failed" | "pending"; detail?: string };
/** "3 of 5 sources synced" with the per-source outcome. */
export function PartialState({ done, total, items, noun = "sources synced", className }: { done: number; total: number; items: PartialItem[]; noun?: string; className?: string }) {
  return (
    <div role="status" className={cn("zone-work state-warn rounded-control border", className)}>
      <p className="text-14 font-medium text-ink">{done} of {total} {noun}</p>
      <ul className="mt-2 space-y-1 text-13 text-ink-2">
        {items.map((it) => (
          <li key={it.label} className="flex items-center gap-2" data-status={it.status}>
            {it.status === "ok" ? <CheckCircle2 className="size-3.5 text-success" aria-hidden /> : it.status === "failed" ? <XCircle className="size-3.5 text-danger" aria-hidden /> : <Clock className="size-3.5 text-ink-3" aria-hidden />}
            <span className="text-ink">{it.label}</span>
            <span className="sr-only">{it.status}</span>
            {it.detail && <span className="text-ink-3">{it.detail}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}
