"use client";
// Lead actions (spec 5 /leads/[id]): log call, WhatsApp template (showcase), email, schedule demo, change status, assign.
// Each button is hidden for roles that cannot act and disabled in a support session; the server action re-checks both.
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus, ChevronDown, Mail, MessageCircle, Phone, UserRoundCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Menu, MenuContent, MenuItem, MenuLabel, MenuTrigger } from "@/components/ui/dropdown";
import { toast, toastResult } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { assignLeads, changeStatus, logCall, logEmail, scheduleDemo, sendWhatsApp } from "../../actions";
import { CALL_OUTCOMES, field, templateLabel } from "../../_lib/sales";
import type { ActionResult } from "@/lib/actions/result";
import { ConflictBanner } from "../../_components/conflict-banner";
import { lt } from "../../_lib/strings";
import { calendarNotice } from "../../_lib/booking-copy";
import { useSession, useVocab } from "@/components/shell/providers";
import { Gate } from "@/components/ui/gate";
import { usePerm } from "../../_components/perm";
import { Input } from "@/components/ui/form";
import { Select } from "@/components/ui/controls";

type LeadInfo = { id: string; name: string; firm: string; accountName?: string; email: string; consentWa: boolean; ownerId: string | null; today: string; tomorrow: string; version?: number | null; status?: string; stageName?: string; calendarConnected?: boolean };
const Lbl = ({ t, children, className }: { t: string; children: ReactNode; className?: string }) => (
  <label className={cn("block", className)}><span className="mb-1 block text-[12px] font-medium text-ink-2">{t}</span>{children}</label>
);
const Foot = ({ onCancel, label, pending, disabled }: { onCancel: () => void; label: string; pending: boolean; disabled?: boolean }) => (
  <div className="flex justify-end gap-2 pt-1"><Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button><Button type="submit" variant="primary" disabled={pending || disabled}>{label}</Button></div>
);

export function LeadActions({ lead, owners }: { lead: LeadInfo; owners: { id: string; name: string }[] }) {
  const [dlg, setDlg] = useState<null | "call" | "wa" | "email" | "demo" | "dq">(null);
  const [pending, start] = useTransition();
  const work = usePerm("workLeads"), assign = usePerm("assignLeads");
  const vv = useVocab(), la = vv.la, WA_TEMPLATES = vv.wa, session = useSession(), tenantName = session.tenant.name;
  // Labels use the workspace's stage names so the menu and the header chip speak the same words.
  const stageWord = (k: string, fallback: string) => (vv.leadStage as Record<string, string | undefined>)[k] ?? fallback;
  const STATUSES = [["new", stageWord("new", "New")], ["contacted", stageWord("contacted", "Contacted")], ["qualified", stageWord("qualified", "Qualified")], ["nurturing", "Nurturing"], ["converted", la.converted]] as const;
  const DQ = vv.ls.a.dq;
  const [tpl, setTpl] = useState<string>(WA_TEMPLATES[0].id);
  const [err, setErr] = useState<string | null>(null);
  const [outcome, setOutcome] = useState("");
  const [conflict, setConflict] = useState(false);
  const [ver, setVer] = useState<number | undefined>(lead.version ?? undefined);
  const router = useRouter();
  useEffect(() => { setVer(lead.version ?? undefined); }, [lead.version]); // a refresh brings the version the page now shows
  const T = lt(vv);
  const close = () => { setDlg(null); setErr(null); };
  const inflight = useRef(false); // a second submit (Enter key, double click) while the first is still saving would book twice
  const run = (fn: () => Promise<ActionResult<{ version?: number } | undefined>>, after?: () => void) => {
    if (inflight.current) return;
    inflight.current = true;
    start(async () => {
      try {
        const r = await fn();
        if (!r.ok && r.code === "conflict") { setConflict(true); close(); return; }
        if (r.ok && r.data?.version) setVer(r.data.version);
        if (!r.ok) { setErr(r.sub ? `${r.message} ${r.sub}` : r.message); toast(r.message, r.sub ?? "Nothing was changed.", { variant: "error" }); return; }
        toastResult(r); close(); after?.();
        router.refresh(); // so the timeline, chip and tasks show the change at once and nobody logs the same thing twice
      } finally { inflight.current = false; }
    });
  };
  const pickStatus = (k: string, label: string) => {
    if (k === lead.status) { toast(`Already ${label}`); return; }
    run(() => changeStatus(lead.id, k, undefined, ver));
  };
  const stageMenuLabel = la.statusLabel.replace(/status/i, "stage");
  const first = lead.name.split(" ")[0];
  const cur = WA_TEMPLATES.find((x) => x.id === tpl) ?? WA_TEMPLATES[0];

  return (
    <div className="flex flex-wrap items-center gap-2">
      {conflict && <div className="w-full"><ConflictBanner title={T("conflictTitle")} body={T("conflictBody")} reload={T("conflictReload")} onReload={() => setConflict(false)} /></div>}
      <Gate can="workLeads"><Button variant="primary" onClick={() => setDlg("call")}><Phone />Log call</Button></Gate>
      <Gate can="workLeads"><Button onClick={() => setDlg("wa")}><MessageCircle />WhatsApp</Button></Gate>
      <Gate can="workLeads"><Button onClick={() => setDlg("email")}><Mail />Email</Button></Gate>
      <Gate can="workLeads"><Button onClick={() => setDlg("demo")}><CalendarPlus />{la.demoBtn}</Button></Gate>
      {work === "support" && <Gate can="workLeads"><Button variant="ghost">Stage<ChevronDown /></Button></Gate>}
      {work === "yes" && (
        <Menu>
          <MenuTrigger asChild><Button variant="ghost" title={lead.stageName ? `Current: ${lead.stageName}` : undefined}>Stage<ChevronDown /></Button></MenuTrigger>
          <MenuContent align="start">
            <MenuLabel>{stageMenuLabel}</MenuLabel>
            {STATUSES.map(([k, l]) => <MenuItem key={k} onSelect={() => pickStatus(k, l)}>{l}{k === lead.status ? " (current)" : ""}</MenuItem>)}
            <MenuItem onSelect={() => setDlg("dq")} className="text-danger">Disqualify…</MenuItem>
          </MenuContent>
        </Menu>
      )}
      {assign === "support" && <Gate can="assignLeads"><Button variant="ghost"><UserRoundCheck />Assign<ChevronDown /></Button></Gate>}
      {assign === "yes" && (
        <Menu>
          <MenuTrigger asChild><Button variant="ghost"><UserRoundCheck />Assign<ChevronDown /></Button></MenuTrigger>
          <MenuContent align="start">
            <MenuLabel>Assign to</MenuLabel>
            {owners.map((o) => <MenuItem key={o.id} onSelect={() => run(() => assignLeads([lead.id], o.id))}>{o.name}{o.id === lead.ownerId ? " (current)" : ""}</MenuItem>)}
          </MenuContent>
        </Menu>
      )}

      <Dialog open={dlg === "call"} onOpenChange={(o) => !o && close()}>
        <DialogContent title="Log a call" description={`${lead.name} · ${lead.firm}`}>
          <form className="space-y-3" onSubmit={(e) => {
            e.preventDefault(); const f = new FormData(e.currentTarget);
            if (!outcome) { setErr("Choose the call outcome."); return; }
            const mins = String(f.get("minutes") ?? "").trim();
            run(() => logCall(lead.id, { outcome, minutes: mins === "" ? null : Number(mins), notes: String(f.get("notes") ?? ""), nextDate: String(f.get("next") ?? "") }), () => setOutcome(""));
          }}>
            <div className="grid grid-cols-2 gap-3">
              <Lbl t="Outcome"><Select name="outcome" className={field} value={outcome} onValueChange={setOutcome} placeholder="Choose an outcome" options={[{ value: "", label: "Choose an outcome" }, ...CALL_OUTCOMES.map((o) => ({ value: o.key, label: o.label }))]} /></Lbl>
              <Lbl t="Duration (min, optional)"><Input name="minutes" className={field} type="number" min={0} max={240} /></Lbl>
            </div>
            <Lbl t="Notes (optional)"><textarea name="notes" className={cn(field, "h-20 py-2")} placeholder={la.callPh} /></Lbl>
            <Lbl t="Next step date (optional, creates a follow-up task)"><Input name="next" className={field} type="date" min={lead.today} /></Lbl>
            {err && <p role="alert" className="text-[12px] text-danger">{err}</p>}
            <Foot onCancel={close} label="Save call" pending={pending} />
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={dlg === "wa"} onOpenChange={(o) => !o && close()}>
        <DialogContent title="Send WhatsApp template" description={session.demo ? "Sample workspace: sending is simulated. Nothing reaches WhatsApp." : "WhatsApp sending is not connected yet. Nothing can be sent or logged from here."}>
          {!lead.consentWa ? (
            <p className="rounded-sm bg-warn-soft px-3 py-2 text-[13px] text-warn-ink">{la.noWa(lead.name)}</p>
          ) : (
            <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(() => sendWhatsApp(lead.id, tpl)); }}>
              <Lbl t="Approved template"><Select className={field} value={tpl} onValueChange={setTpl} options={WA_TEMPLATES.map((x) => ({ value: x.id, label: templateLabel(x) }))} /></Lbl>
              <div className="rounded-md border border-line bg-paper p-3 text-[13px] leading-5 text-ink-2" lang={cur.lang === "Tamil" ? "ta" : "en"}>
                {cur.body.replace("{{1}}", first).replace("{{2}}", lead.firm)}
              </div>
              {err && <p role="alert" className="text-[12px] text-danger">{err}</p>}
              <Foot onCancel={close} label={session.demo ? "Send (simulated)" : "Sending not connected"} pending={pending} disabled={!session.demo} />
            </form>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={dlg === "email"} onOpenChange={(o) => !o && close()}>
        <DialogContent title="Email" description={`Write to ${lead.email}. Open your mail app first; log it on the timeline only after you have actually sent it.`}>
          <form className="space-y-3" onSubmit={(e) => {
            e.preventDefault(); const f = new FormData(e.currentTarget); const subject = String(f.get("subject"));
            run(() => logEmail(lead.id, subject));
          }}>
            <Lbl t="Subject"><Input name="subject" required className={field} defaultValue={la.emailSubject(tenantName, lead.accountName ?? lead.firm)} /></Lbl>
            <Lbl t="Message (draft, edit before sending)"><textarea name="body" className={cn(field, "h-28 py-2")} defaultValue={la.emailBody(first, tenantName)} /></Lbl>
            {err && <p role="alert" className="text-[12px] text-danger">{err}</p>}
            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <Button type="button" variant="ghost" onClick={close}>Cancel</Button>
              <Button type="button" onClick={(e) => {
                const form = e.currentTarget.closest("form"); if (!form) return;
                const f = new FormData(form); const subject = String(f.get("subject") ?? ""), body = String(f.get("body") ?? "");
                window.location.href = `mailto:${lead.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
              }}>Open mail app</Button>
              <Button type="submit" variant="primary" disabled={pending}>I sent it: log it</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={dlg === "demo"} onOpenChange={(o) => !o && close()}>
        <DialogContent title={la.demoTitle} description={la.demoDesc(lead.accountName ?? lead.firm)}>
          <form className="space-y-3" onSubmit={(e) => {
            e.preventDefault(); if (pending) return; const f = new FormData(e.currentTarget);
            run(() => scheduleDemo(lead.id, { date: String(f.get("date")), time: String(f.get("time")), minutes: Number(f.get("minutes")), mode: String(f.get("mode")) }));
          }}>
            <div className="grid grid-cols-2 gap-3">
              <Lbl t="Date"><Input name="date" className={field} type="date" defaultValue={lead.tomorrow} min={lead.today} required /></Lbl>
              <Lbl t="Time (IST)"><Input name="time" className={field} type="time" defaultValue="17:30" min="08:00" max="20:00" required /></Lbl>
              <Lbl t="Duration"><Select name="minutes" className={field} defaultValue="30" options={[{ value: "30", label: "30 min" }, { value: "45", label: "45 min" }]} /></Lbl>
              <Lbl t="Mode"><Select name="mode" className={field} defaultValue={la.modes[0]} options={la.modes.map((m) => ({ value: m, label: m }))} /></Lbl>
            </div>
            <p role="note" className="rounded-sm bg-warn-soft px-3 py-2 text-[12px] leading-5 text-warn-ink">{session.demo ? "Sample workspace: nothing is saved or sent." : calendarNotice(!!lead.calendarConnected)}</p>
            <p className="text-[12px] text-ink-3">{la.demoNote}</p>
            {err && <p role="alert" className="text-[12px] text-danger">{err}</p>}
            <Foot onCancel={close} label={pending ? "Saving…" : la.demoFoot} pending={pending} />
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={dlg === "dq"} onOpenChange={(o) => !o && close()}>
        <DialogContent title={`Disqualify ${lead.name}?`} description={la.dqDesc}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); run(() => changeStatus(lead.id, "disqualified", String(f.get("reason")), ver)); }}>
            <Lbl t="Reason"><select name="reason" className={field} required defaultValue=""><option value="" disabled>Choose a reason</option>{DQ.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Lbl>
            {err && <p role="alert" className="text-[12px] text-danger">{err}</p>}
            <Foot onCancel={close} label="Disqualify" pending={pending} />
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
