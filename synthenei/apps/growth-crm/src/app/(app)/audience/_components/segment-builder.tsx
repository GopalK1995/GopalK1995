"use client";
import { useMemo, useState, useTransition } from "react";
import { SizeBars } from "./size-bars";
import { Download, Save, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusChip } from "@/components/ui/badge";
import { num, pct } from "@/lib/format";
import { cn } from "@/lib/utils";
import { SmallSample } from "@/components/ui/misc";
import type { SegLead } from "../../campaigns/_lib/marketing";
import { exportSegment, saveSegment, sendSegmentToCampaign } from "../../campaigns/_actions";
import { MktGate, notify } from "../../campaigns/_components/action";
import { useVocab } from "@/components/shell/providers";
import { Input } from "@/components/ui/form";
import { Select } from "@/components/ui/controls";

type FieldKey = "district" | "size" | "title" | "practice" | "court" | "channel";
type Rule = { field: FieldKey; values: string[] };
const FIELD_KEYS: FieldKey[] = ["district", "size", "title", "practice", "court", "channel"];
const valueOf = (l: SegLead, f: FieldKey, hosp: boolean, courtOpts: string[]) => (f === "court" ? (hosp ? l.room : l.highCourt ? courtOpts[0] : courtOpts[1]) : f === "channel" ? l.channel : l[f]);

/** Rule builder: AND across rules, OR within a rule's values. Counts recompute as you click (aggregates only). */
export function SegmentBuilder({ leads, options, campaigns, channelLabel }: {
  leads: SegLead[]; options: Record<FieldKey, string[]>; campaigns: { id: string; name: string; channel: string }[]; channelLabel: Record<string, string>;
}) {
  const v = useVocab(), a = v.au, hosp = v.id === "hospitality";
  const FIELDS = FIELD_KEYS.map((key) => ({ key, label: a.fields[key] }));
  const [name, setName] = useState(a.initName);
  const [rules, setRules] = useState<Rule[]>(a.initRules as Rule[]);
  const [adding, setAdding] = useState<FieldKey | "">("");
  const [target, setTarget] = useState(campaigns[0]?.id ?? "");
  const [pending, start] = useTransition();

  const match = useMemo(() => leads.filter((l) => rules.every((r) => !r.values.length || r.values.includes(valueOf(l, r.field, hosp, a.courtOpts)))), [leads, rules]);
  const demos = match.filter((l) => l.demo).length, closed = match.filter((l) => l.closed).length, won = match.filter((l) => l.won).length;
  const consented = match.filter((l) => l.marketingConsent).length;
  const toggle = (i: number, v: string) => setRules((rs) => rs.map((r, j) => (j === i ? { ...r, values: r.values.includes(v) ? r.values.filter((x) => x !== v) : [...r.values, v] } : r)));
  const label = (f: FieldKey, x: string) => (f === "channel" ? channelLabel[x] ?? x : f === "size" && x !== "Unknown" ? v.partySize[x as keyof typeof v.partySize] ?? x : x);
  const free = FIELDS.filter((f) => !rules.some((r) => r.field === f.key));

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_280px]">
      <div className="min-w-0 space-y-3">
        <label className="block">
          <span className="mb-1 block text-[12px] font-medium text-ink-2">Segment name</span>
          <Input value={name} onChange={(e) => setName(e.target.value)} className="h-9 w-full rounded-sm px-2.5 text-[13px]" />
        </label>
        {rules.map((r, i) => (
          <fieldset key={r.field} className="rounded-sm border border-line p-3">
            <legend className="sr-only">{FIELDS.find((f) => f.key === r.field)!.label}</legend>
            <div className="mb-2 flex items-center justify-between gap-2 text-[12px]">
              <span><span className="font-mono text-12 text-ink-3">{i === 0 ? "WHERE" : "AND"}</span> <span className="font-medium text-ink">{FIELDS.find((f) => f.key === r.field)!.label}</span> <span className="text-ink-3">is any of</span></span>
              <button type="button" onClick={() => setRules((rs) => rs.filter((_, j) => j !== i))} className="grid size-7 place-items-center rounded-sm text-ink-3 hover:bg-paper-2 hover:text-ink" aria-label={`Remove ${FIELDS.find((f) => f.key === r.field)!.label} rule`}><X className="size-3.5" /></button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {options[r.field].map((v) => {
                const on = r.values.includes(v);
                return (
                  <button key={v} type="button" aria-pressed={on} onClick={() => toggle(i, v)}
                    className={cn("h-8 rounded-sm border px-2.5 text-[12px] transition-colors duration-150", on ? "border-accent bg-accent-soft text-accent-strong" : "border-line bg-surface text-ink-2 hover:border-line-strong", v === "Unknown" && !on && "text-ink-3")}>
                    {label(r.field, v)}
                  </button>
                );
              })}
            </div>
          </fieldset>
        ))}
        {free.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor="seg-add">Add rule</label>
            <select id="seg-add" value={adding} onChange={(e) => setAdding(e.target.value as FieldKey)} className="h-8 rounded-sm border border-field-line bg-surface ps-2.5 pe-7 text-[12px] text-ink-2">
              <option value="">Add a rule…</option>
              {free.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
            </select>
            <Button size="sm" variant="ghost" disabled={!adding} onClick={() => { if (adding) { setRules((rs) => [...rs, { field: adding, values: [] }]); setAdding(""); } }}>Add</Button>
          </div>
        )}
      </div>

      <div className="rounded-md border border-line bg-paper p-4" aria-live="polite">
        <div className="text-[12px] text-ink-3">{a.matching}</div>
        <div className="text-[28px] font-semibold leading-9 text-ink num">{num(match.length)}<span className="ms-1 text-[13px] font-normal text-ink-3">of {num(leads.length)}</span></div>
        <SizeBars match={match.length} everyone={leads.length} consented={consented} />
        <dl className="mt-3 space-y-1.5 text-[12px]">
          <div className="flex justify-between"><dt className="text-ink-3">{a.convRow}</dt><dd className="font-medium text-ink num">{pct(match.length ? demos / match.length : NaN, 0)}{match.length < 20 && <SmallSample className="ms-1 font-normal" />}</dd></div>
          <div className="flex justify-between"><dt className="text-ink-3">Win rate (closed)</dt><dd className="font-medium text-ink num">{closed ? pct(won / closed, 0) : "–"}{closed > 0 && closed < 20 && <SmallSample className="ms-1 font-normal" />}</dd></div>
          <div className="flex justify-between"><dt className="text-ink-3">Marketing consent</dt><dd className="font-medium text-ink num">{consented} <span className="font-normal text-ink-3">exportable</span></dd></div>
        </dl>
        <div className="mt-4 space-y-2 border-t border-line pt-4">
          <MktGate can="editSegments">
            <Button className="w-full" disabled={pending} onClick={() => start(async () => notify(await saveSegment(name, rules.filter((r) => r.values.length).length)))}><Save />Save segment</Button>
          </MktGate>
          <div className="flex items-center justify-between gap-2 pt-1">
            <label htmlFor="seg-cmp" className="text-[12px] font-medium text-ink-2">Send to campaign</label>
            <StatusChip status="showcase" />
          </div>
          <Select id="seg-cmp" value={target} onValueChange={setTarget} className="h-9 text-[12px]" options={campaigns.map((c) => ({ value: c.id, label: c.name }))} />
          <MktGate can="editCampaigns">
            <Button variant="primary" className="w-full" disabled={pending || !match.length} onClick={() => start(async () => notify(await sendSegmentToCampaign(name, match.length, target)))}><Send />Attach to campaign</Button>
          </MktGate>
          <MktGate can="exportCsv">
            <Button variant="ghost" className="w-full" disabled={pending || !consented} onClick={() => start(async () => notify(await exportSegment(name, consented)))}><Download />Export {consented} for platform upload</Button>
          </MktGate>
          <p className="text-12 leading-4 text-ink-3">Export leaves out contacts without marketing consent and is audit-logged.</p>
        </div>
      </div>
    </div>
  );
}
