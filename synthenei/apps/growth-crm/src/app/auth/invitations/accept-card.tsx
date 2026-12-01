"use client";
import { useState, useTransition } from "react";
import { acceptInvitationAction } from "./actions";

export interface CardLabels { invited: string; accept: string; accepting: string; error: string }

/** One pending invitation: accept calls the server action (C7 result), then opens the workspace. */
export function AcceptCard({ id, text, next, labels }: { id: string; text: string; next: string; labels: CardLabels }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState(false);
  const go = () => start(async () => {
    const r = await acceptInvitationAction({ id, next: next || null });
    if (r.ok && r.data?.to) window.location.assign(r.data.to);
    else setErr(true);
  });
  return (
    <div className="rounded-sm border border-line bg-surface p-3">
      <p className="text-[14px]">{text}</p>
      {err && <p role="alert" className="mt-2 text-[13px] text-danger">{labels.error}</p>}
      <button type="button" onClick={go} disabled={pending} className="mt-3 h-10 w-full rounded-sm bg-accent px-3 text-[14px] font-medium text-accent-ink focus-ring disabled:opacity-60">{pending ? labels.accepting : labels.accept}</button>
    </div>
  );
}
