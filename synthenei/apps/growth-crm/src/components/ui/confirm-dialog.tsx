"use client";
import { useState, type ReactNode } from "react";
import { Button } from "./button";
import { Dialog, DialogClose, DialogContent } from "./dialog";

/**
 * The one confirmation primitive for destructive or hard-to-reverse actions (replaces window.confirm).
 * Controlled: the caller owns `open`. `onConfirm` may be async; the dialog stays open and shows a busy state until it settles.
 * Cancel is the first focusable button, so Enter on open never confirms by accident. Role is alertdialog.
 */
export function ConfirmDialog({ open, onOpenChange, title, description, confirmLabel, cancelLabel = "Cancel", tone = "danger", onConfirm }: {
  open: boolean; onOpenChange: (open: boolean) => void;
  title: ReactNode; description?: ReactNode; confirmLabel: ReactNode; cancelLabel?: ReactNode;
  tone?: "danger" | "primary";
  onConfirm: () => void | Promise<unknown>;
}) {
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try { await onConfirm(); } finally { setBusy(false); onOpenChange(false); }
  };
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!busy) onOpenChange(o); }}>
      <DialogContent role="alertdialog" title={title} description={description} className="max-w-md">
        <div className="flex justify-end gap-2">
          <DialogClose asChild><Button type="button" variant="ghost" disabled={busy}>{cancelLabel}</Button></DialogClose>
          <Button type="button" variant={tone === "danger" ? "danger" : "primary"} loading={busy} onClick={go} data-testid="confirm-dialog-confirm">{confirmLabel}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Convenience for the common "button opens a confirm" case: returns the dialog element plus an `ask` opener. */
export function useConfirm() {
  const [open, setOpen] = useState(false);
  return { open, setOpen, ask: () => setOpen(true) };
}
