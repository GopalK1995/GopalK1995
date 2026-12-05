"use client";
// Edit a campaign. The UTM and channel are fixed so attribution holds. A version conflict says so and offers a reload.
import { stdFieldDef } from "@/components/fields/form-field";
import { FieldInput } from "@/components/fields/field-input";
import { fieldCls } from "@/components/ui/field-styles";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil } from "lucide-react";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { editCampaign } from "../../_actions";
import { MktGate, notify } from "../../_components/action";
import { Input } from "@/components/ui/form";

const field = fieldCls;
const lbl = "mb-1 block text-[12px] font-medium text-ink-2";
type C = { id: string; name: string; objective: string; budget: number; startDate: string; endDate: string | null; version?: number };

export function EditCampaignDialog({ c }: { c: C }) {
  const router = useRouter();
  const [name, setName] = useState(c.name), [objective, setObjective] = useState(c.objective), [budget, setBudget] = useState(String(c.budget || ""));
  const [starts, setStarts] = useState(c.startDate), [ends, setEnds] = useState(c.endDate ?? "");
  const [conflict, setConflict] = useState(false);
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const save = async () => {
    setPending(true);
    try {
      const r = await editCampaign(c.id, { name, objective: objective || null, budget: Number(budget), startsOn: starts || null, endsOn: ends || null }, c.version);
      notify(r);
      setConflict(!r.ok && r.code === "conflict");
      if (r.ok) { setOpen(false); router.refresh(); }
    } finally { setPending(false); }
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <MktGate can="editCampaigns"><DialogTrigger asChild><Button variant="primary"><Pencil />Edit</Button></DialogTrigger></MktGate>
      <DialogContent title="Edit campaign" description="Name, dates, budget and objective can change. The UTM stays fixed so attribution holds.">
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void save(); }}>
          <div><label className={lbl} htmlFor="ec-name">Name</label><Input id="ec-name" className={field} value={name} onChange={(e) => setName(e.target.value)} required /></div>
          <div><label className={lbl} htmlFor="ec-obj">Objective</label><Input id="ec-obj" className={field} value={objective} onChange={(e) => setObjective(e.target.value)} /></div>
          <div className="grid gap-3 sm:grid-cols-3">
            <FieldInput def={stdFieldDef("budget", "Budget", "money", { required: true })} value={budget} onChange={(v) => setBudget(String(v ?? "").replace(/[^\d.]/g, ""))} />
            <div><label className={lbl} htmlFor="ec-s">Starts</label><Input id="ec-s" type="date" className={field} value={starts} onChange={(e) => setStarts(e.target.value)} /></div>
            <div><label className={lbl} htmlFor="ec-e">Ends</label><Input id="ec-e" type="date" className={field} value={ends} onChange={(e) => setEnds(e.target.value)} /></div>
          </div>
          {conflict && (
            <p role="alert" className="flex items-center justify-between gap-2 rounded-sm border border-warn px-3 py-2 text-[12px] text-warn-ink">
              Someone else changed this campaign. Reload to see their version, then apply your change again.
              <Button type="button" size="sm" variant="secondary" onClick={() => router.refresh()}>Reload</Button>
            </p>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <DialogClose asChild><Button type="button" variant="ghost">Cancel</Button></DialogClose>
            <Button type="submit" variant="primary" disabled={pending}>Save changes</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
