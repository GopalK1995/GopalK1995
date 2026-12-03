"use client";
import { fieldCls } from "@/components/ui/field-styles";
import { CalendarPlus, MessageCircle, Phone } from "lucide-react";
import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Gate } from "@/components/ui/gate";
import { toast, toastResult } from "@/components/ui/toast";
import { useSession } from "@/components/shell/providers";
import { can } from "@/lib/auth/roles";
import { useVocab } from "@/components/shell/providers";
import { Input } from "@/components/ui/form";
import { Select } from "@/components/ui/controls";
import { logCall, scheduleDemo } from "@/app/(app)/leads/actions";
import { templateLabel } from "@/app/(app)/leads/_lib/sales";

const field = fieldCls;
const Lbl = ({ t, children }: { t: string; children: ReactNode }) => <label className="block"><span className="mb-1 block text-[12px] font-medium text-ink-2">{t}</span>{children}</label>;

type Target = { leadId?: string; leadName?: string; firm?: string };
export type QuickLead = { id: string; name: string; firm?: string };
const CALL_OUTCOMES = ["Connected", "No answer", "Busy", "Wrong number", "Call back later"] as const;
const OUTCOME_KEY: Record<string, string> = { Connected: "connected", "No answer": "no_answer", Busy: "busy", "Wrong number": "wrong_number", "Call back later": "call_back_later" };
const SAMPLE_NOTE = "Sample workspace: this is not saved.";

/** Lead picker: shown only when the dialog was not opened for one specific lead. Blank by default, never preselected. */
function LeadPick({ t, leads, value, onChange }: { t?: Target; leads?: QuickLead[]; value: string; onChange: (v: string) => void }) {
  if (t?.leadId) return null;
  return (
    <Lbl t="Lead">
      <Select className={field} value={value} onValueChange={onChange} searchable placeholder="Choose a lead"
        options={[{ value: "", label: "Choose a lead" }, ...(leads ?? []).map((l) => ({ value: l.id, label: l.firm ? `${l.name} · ${l.firm}` : l.name }))]} />
    </Lbl>
  );
}

/** Logs a call the user already made. Outcome, duration and notes are entered by the user; nothing is preselected or invented. */
export function LogCallDialog({ t, trigger, leads }: { t?: Target; trigger: ReactNode; leads?: QuickLead[] }) {
  const { demo } = useSession();
  const [open, setOpen] = useState(false);
  const [lead, setLead] = useState("");
  const [outcome, setOutcome] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const leadId = t?.leadId ?? lead;
  const reset = () => { setLead(""); setOutcome(""); setErr(null); };
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent title="Log a call" description={t?.leadName ? `${t.leadName}${t.firm ? ` · ${t.firm}` : ""}` : "Record a call you already made. Pick the lead and what happened."}>
        <form className="space-y-3" onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          if (!leadId) { setErr("Choose the lead you called."); return; }
          if (!outcome) { setErr("Choose the call outcome."); return; }
          const mins = String(f.get("duration_min") ?? "").trim();
          start(async () => {
            const r = await logCall(leadId, { outcome: OUTCOME_KEY[outcome] ?? outcome, minutes: mins === "" ? null : Number(mins), notes: String(f.get("notes") ?? ""), nextDate: String(f.get("next_step_at") ?? "") });
            if (!r.ok) { setErr(r.message); toast(r.message, "Nothing was saved.", { variant: "error" }); return; }
            toastResult(r); setOpen(false); reset(); router.refresh();
          });
        }}>
          <LeadPick t={t} leads={leads} value={lead} onChange={setLead} />
          <div className="grid grid-cols-2 gap-3">
            <Lbl t="Outcome"><Select name="outcome" className={field} value={outcome} onValueChange={setOutcome} placeholder="Choose an outcome" options={[{ value: "", label: "Choose an outcome" }, ...CALL_OUTCOMES.map((o) => ({ value: o, label: o }))]} /></Lbl>
            <Lbl t="Duration (min, optional)"><Input name="duration_min" className={field} type="number" min={0} max={240} /></Lbl>
          </div>
          <Lbl t="Notes (optional)"><textarea name="notes" className={field + " h-20 py-2"} /></Lbl>
          <Lbl t="Next step date (optional, creates a follow-up task)"><Input name="next_step_at" className={field} type="date" /></Lbl>
          {demo && <p className="text-[12px] text-ink-3">{SAMPLE_NOTE}</p>}
          {err && <p role="alert" className="text-[12px] text-danger">{err}</p>}
          <div className="flex justify-end gap-2 pt-1"><Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" variant="primary" disabled={pending}>Save call</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Sample workspaces only: real sessions never see this button, because nothing can be sent until the WhatsApp Cloud API is connected. */
export function WhatsAppDialog({ t, trigger, consent = true }: { t?: Target; trigger: ReactNode; consent?: boolean }) {
  const [open, setOpen] = useState(false);
  const vv = useVocab(), WA = vv.waQuick.length ? vv.waQuick : vv.wa, q = vv.qa;
  const [tpl, setTpl] = useState(WA[0].id);
  const cur = WA.find((x) => x.id === tpl) ?? WA[0];
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent title="Preview WhatsApp template" description="Sample workspace: messages are simulated, nothing reaches WhatsApp.">
        {!consent ? <p className="rounded-sm bg-warn-soft px-3 py-2 text-[13px] text-warn-ink">{q.consentMsg}</p> : (
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setOpen(false); toast(`Template ${templateLabel(cur)} previewed${t?.leadName ? ` for ${t.leadName}` : ""}`, "Sample workspace: simulated, not sent, not saved."); }}>
            <Lbl t="Approved template"><Select name="template" className={field} value={tpl} onValueChange={setTpl} options={WA.map((x) => ({ value: x.id, label: templateLabel(x) }))} /></Lbl>
            <div className="rounded-md border border-line bg-paper p-3 text-[13px] leading-5 text-ink-2">{cur.body.replace("{{1}}", t?.leadName?.split(" ")[0] ?? "the lead").replace("{{2}}", t?.firm ?? "your firm")}</div>
            <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" variant="primary">Preview (simulated)</Button></div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function ScheduleDemoDialog({ t, trigger, leads }: { t?: Target; trigger: ReactNode; leads?: QuickLead[] }) {
  const { demo } = useSession();
  const q = useVocab().qa;
  const [open, setOpen] = useState(false);
  const [lead, setLead] = useState("");
  const [mode, setMode] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const leadId = t?.leadId ?? lead;
  const reset = () => { setLead(""); setMode(""); setErr(null); };
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent title={q.demoTitle} description={t?.firm ? `${t.firm} · times in IST` : "Times in IST"}>
        <form className="space-y-3" onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const date = String(f.get("date") ?? ""), time = String(f.get("time") ?? "");
          if (!leadId) { setErr("Choose the lead."); return; }
          if (!date || !time) { setErr("Pick a date and a time."); return; }
          if (!mode) { setErr("Choose how it will happen."); return; }
          start(async () => {
            const r = await scheduleDemo(leadId, { date, time, minutes: Number(f.get("duration") ?? 30), mode });
            if (!r.ok) { setErr(r.message); toast(r.message, "Nothing was saved.", { variant: "error" }); return; }
            toastResult(r); setOpen(false); reset(); router.refresh();
          });
        }}>
          <LeadPick t={t} leads={leads} value={lead} onChange={setLead} />
          <div className="grid grid-cols-2 gap-3">
            <Lbl t="Date"><Input name="date" className={field} type="date" /></Lbl>
            <Lbl t="Time (IST)"><Input name="time" className={field} type="time" min="08:00" max="20:00" /></Lbl>
            <Lbl t="Duration"><Select name="duration" className={field} defaultValue="30" options={[{ value: "30", label: "30 min" }, { value: "45", label: "45 min" }]} /></Lbl>
            <Lbl t="Mode"><Select className={field} value={mode} onValueChange={setMode} placeholder="Choose a mode" options={[{ value: "", label: "Choose a mode" }, ...q.demoModes.map((m) => ({ value: m, label: m }))]} /></Lbl>
          </div>
          {demo && <p className="text-[12px] text-ink-3">{SAMPLE_NOTE}</p>}
          {err && <p role="alert" className="text-[12px] text-danger">{err}</p>}
          <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" variant="primary" disabled={pending}>Schedule</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function QuickActions({ t, size = "md", consent = true, leads }: { t?: Target; size?: "sm" | "md"; consent?: boolean; leads?: QuickLead[] }) {
  const { role, support, demo } = useSession();
  const q = useVocab().qa;
  const call = <Button size={size}><Phone />Log call</Button>;
  const wa = <Button size={size}><MessageCircle />WhatsApp template</Button>;
  const sched = <Button size={size} variant="primary"><CalendarPlus />{q.demoBtn}</Button>;
  if (!can("workLeads", { role, support })) return <div className="flex flex-wrap gap-2"><Gate can="workLeads">{call}</Gate>{demo && <Gate can="workLeads">{wa}</Gate>}<Gate can="workLeads">{sched}</Gate></div>;
  return (
    <div className="flex flex-wrap gap-2">
      <LogCallDialog t={t} leads={leads} trigger={call} />
      {demo && <WhatsAppDialog t={t} consent={consent} trigger={wa} />}
      <ScheduleDemoDialog t={t} leads={leads} trigger={sched} />
    </div>
  );
}
