"use client";
// Per-row "..." menu on a booking in the Activity timeline: reschedule (date, time, duration, mode) or cancel with a confirm step.
// Bookings live in the CRM only (see _lib/booking-copy.ts): rescheduling or cancelling sends nothing to a calendar.
import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/dropdown";
import { toast, toastResult } from "@/components/ui/toast";
import { Input } from "@/components/ui/form";
import { Select } from "@/components/ui/controls";
import { useVocab } from "@/components/shell/providers";
import { cn } from "@/lib/utils";
import { cancelMeeting, rescheduleMeeting } from "../../actions";
import { field } from "../../_lib/sales";

export type MeetingInfo = { id: string; scheduledAt: string; date: string; time: string; minutes: number; mode: string; cancelled: boolean };

const Lbl = ({ t, children }: { t: string; children: ReactNode }) => (
  <label className="block"><span className="mb-1 block text-[12px] font-medium text-ink-2">{t}</span>{children}</label>
);

export function MeetingMenu({ leadId, meeting, today, title }: { leadId: string; meeting: MeetingInfo; today: string; title: string }) {
  const [dlg, setDlg] = useState<null | "edit" | "cancel">(null);
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const modes = useVocab().la.modes as readonly string[];
  const modeOpts = (modes.includes(meeting.mode) ? [...modes] : [meeting.mode, ...modes]).map((m) => ({ value: m, label: m }));
  const durOpts = [...new Set([30, 45, meeting.minutes])].sort((a, b) => a - b).map((m) => ({ value: String(m), label: `${m} min` }));
  const close = () => { setDlg(null); setErr(null); };
  const run = (fn: () => ReturnType<typeof cancelMeeting>) => start(async () => {
    const r = await fn();
    if (!r.ok) { setErr(r.message + (r.sub ? ` ${r.sub}` : "")); toast(r.message, r.sub ?? "Nothing was changed.", { variant: "error" }); return; }
    toastResult(r); close(); router.refresh();
  });
  if (meeting.cancelled) return null;
  return (
    <>
      <Menu>
        <MenuTrigger asChild><Button variant="ghost" size="icon" aria-label={`Booking options: ${title}`}><MoreHorizontal /></Button></MenuTrigger>
        <MenuContent align="end">
          <MenuItem onSelect={() => setDlg("edit")}>Reschedule</MenuItem>
          <MenuItem onSelect={() => setDlg("cancel")} className="text-danger">Cancel booking</MenuItem>
        </MenuContent>
      </Menu>

      <Dialog open={dlg === "edit"} onOpenChange={(o) => !o && close()}>
        <DialogContent title="Reschedule booking" description="Saved in the CRM only. No calendar invite is sent or changed.">
          <form className="space-y-3" onSubmit={(e) => {
            e.preventDefault(); if (pending) return; const f = new FormData(e.currentTarget);
            run(() => rescheduleMeeting(leadId, meeting.id, { date: String(f.get("date")), time: String(f.get("time")), minutes: Number(f.get("minutes")), mode: String(f.get("mode")), expectedAt: meeting.scheduledAt }));
          }}>
            <div className="grid grid-cols-2 gap-3">
              <Lbl t="Date"><Input name="date" className={field} type="date" defaultValue={meeting.date} min={today} required /></Lbl>
              <Lbl t="Time (IST)"><Input name="time" className={field} type="time" defaultValue={meeting.time} min="08:00" max="20:00" required /></Lbl>
              <Lbl t="Duration"><Select name="minutes" className={field} defaultValue={String(meeting.minutes)} options={durOpts} /></Lbl>
              <Lbl t="Mode"><Select name="mode" className={field} defaultValue={meeting.mode} options={modeOpts} /></Lbl>
            </div>
            {err && <p role="alert" className="text-[12px] text-danger">{err}</p>}
            <div className="flex justify-end gap-2 pt-1"><Button type="button" variant="ghost" onClick={close}>Keep as is</Button><Button type="submit" variant="primary" disabled={pending}>{pending ? "Saving…" : "Save new time"}</Button></div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={dlg === "cancel"} onOpenChange={(o) => !o && close()}>
        <DialogContent title="Cancel this booking?" description={`${title}, ${meeting.date} ${meeting.time} IST. It stays on the timeline marked cancelled. Nobody is notified.`}>
          {err && <p role="alert" className={cn("text-[12px] text-danger")}>{err}</p>}
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={close}>Keep booking</Button>
            <Button type="button" variant="primary" disabled={pending} onClick={() => run(() => cancelMeeting(leadId, meeting.id))}>{pending ? "Cancelling…" : "Cancel booking"}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
