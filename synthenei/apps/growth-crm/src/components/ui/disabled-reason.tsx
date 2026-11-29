"use client";
import { cloneElement, useId, type ReactElement } from "react";
import { Tip } from "./tooltip";

/**
 * The one disabled-with-reason pattern. Wraps a control that is unavailable for a stated reason ("Needs the leads.export permission").
 * The control stays focusable (aria-disabled, not `disabled`) and keeps its own props; click and Enter/Space are swallowed.
 * The reason is linked with aria-describedby, shown in a tooltip on hover and focus, and with `visible` also rendered as
 * helper text next to the control so touch and keyboard users never depend on hover. Pass `reason` falsy to leave the control untouched.
 * Do not wrap the control in a tabIndex span: that adds an unnamed tab stop.
 */
export function DisabledReason({ reason, visible = false, className, children }: { reason?: string | null; visible?: boolean; className?: string; children: ReactElement<Record<string, unknown>> }) {
  const id = useId();
  if (!reason) return children;
  const child = cloneElement(children, {
    "aria-disabled": true,
    "aria-describedby": id,
    "data-disabled-reason": "true",
    onClick: (e: { preventDefault: () => void; stopPropagation: () => void }) => { e.preventDefault(); e.stopPropagation(); },
    onKeyDown: (e: { key: string; preventDefault: () => void }) => { if (e.key === "Enter" || e.key === " ") e.preventDefault(); },
  });
  return (
    <>
      <Tip content={reason}>{child}</Tip>
      <span id={id} className={visible ? (className ?? "block text-12 leading-4 text-ink-3") : "sr-only"} data-testid={visible ? "disabled-reason-text" : undefined}>{reason}</span>
    </>
  );
}
