import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Info, XCircle, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type CalloutTone = "note" | "info" | "success" | "warn" | "danger";

const TONE: Record<CalloutTone, { box: string; icon: LucideIcon; iconCls: string }> = {
  note: { box: "border-line-strong bg-surface text-ink-2", icon: Info, iconCls: "text-ink-3" },
  info: { box: "border-info/30 bg-info-soft text-ink", icon: Info, iconCls: "text-info" },
  success: { box: "border-success/30 bg-success-soft text-ink", icon: CheckCircle2, iconCls: "text-success" },
  warn: { box: "border-warn/40 bg-warn-soft text-warn-ink", icon: AlertTriangle, iconCls: "" },
  danger: { box: "border-danger/25 bg-danger-soft text-danger", icon: XCircle, iconCls: "" },
};

/**
 * The one inline message box (AUD-079). Every notice, warning and inline failure goes through it so tone, icon and screen-reader
 * behaviour are the same everywhere. Only `danger` is announced as an alert; everything else is a polite status/note, so a banner that
 * carries a table (a merge diff) does not read itself out unless it is an error. Put a retry or follow-up control in `action`.
 */
export function Callout({ tone = "note", title, icon, action, children, className, role, ...rest }: {
  tone?: CalloutTone; title?: ReactNode; icon?: LucideIcon | false; action?: ReactNode; children?: ReactNode; className?: string;
  role?: "alert" | "status" | "note"; id?: string; "data-cy"?: string; "data-testid"?: string;
}) {
  const t = TONE[tone];
  const Icon = icon === false ? null : icon ?? t.icon;
  return (
    <div role={role ?? (tone === "danger" ? "alert" : tone === "note" ? "note" : "status")} {...rest}
      className={cn("flex flex-wrap items-start gap-x-3 gap-y-2 rounded-control border px-3 py-2 text-[13px] leading-5", t.box, className)}>
      {Icon && <Icon className={cn("mt-0.5 size-4 shrink-0", t.iconCls)} strokeWidth={1.75} aria-hidden />}
      <div className="min-w-0 flex-1">
        {title && <p className="font-medium text-ink">{title}</p>}
        {children && <div className={cn(title && "mt-0.5 text-[12px] leading-4", tone === "danger" || tone === "warn" ? "" : "text-ink-2")}>{children}</div>}
      </div>
      {action && <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div>}
    </div>
  );
}
