"use client";
import { useRouter } from "next/navigation";
import { fieldCls } from "@/components/ui/field-styles";
import { FilePlus2, NotebookPen, Upload } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { toastResult } from "@/components/ui/toast";
import { accountAction } from "../actions";
import { Gated } from "./gated";
import { useVocab } from "@/components/shell/providers";
import type { Verdict } from "./perms";
import { CreateAccountDialog, ExportAccountsButton } from "./record-actions";
import { Input } from "@/components/ui/form";
import { Select } from "@/components/ui/controls";

const field = fieldCls;
const Lbl = ({ t, children }: { t: string; children: ReactNode }) => <label className="block"><span className="mb-1 block text-[12px] font-medium text-ink-2">{t}</span>{children}</label>;

type Kind = Parameters<typeof accountAction>[0];
function useRun(kind: Kind, accountId: string | null, done?: () => void) {
  // Plain state, not a transition, so the dialog closes as soon as the action returns (a transition waits for the refresh).
  const [pending, setPending] = useState(false);
  const router = useRouter();
  const run = async (form: Record<string, string>) => {
    setPending(true);
    try {
      const r = await accountAction(kind, accountId, form);
      toastResult(r);
      if (r.ok) { done?.(); router.refresh(); }
    } finally { setPending(false); }
  };
  return { pending, run };
}
const formObj = (e: React.FormEvent<HTMLFormElement>) => Object.fromEntries([...new FormData(e.currentTarget).entries()].map(([k, v]) => [k, String(v)]));

function FormDialog({ v, trigger, title, description, kind, accountId, submit, children }: {
  v: Verdict; trigger: ReactNode & React.ReactElement<{ disabled?: boolean }>; title: string; description?: string; kind: Kind; accountId: string | null; submit: string; children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const { pending, run } = useRun(kind, accountId, () => setOpen(false));
  if (!v.ok) return <Gated v={v}>{trigger}</Gated>;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent title={title} description={description}>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(formObj(e)); }}>
          {children}
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={pending}>{pending ? "Checking…" : submit}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ListActions({ create, importV, exportV, districts, owners }: { create: Verdict; importV: Verdict; exportV: Verdict; districts: string[]; owners: { id: string; name: string }[] }) {
  const imp = useRun("importCsv", null);
  return (
    <>
      <Gated v={importV}><Button size="sm" onClick={() => imp.run({})} disabled={imp.pending}><Upload />Import CSV</Button></Gated>
      <ExportAccountsButton v={exportV} />
      <CreateAccountDialog v={create} owners={owners} districts={districts} />
    </>
  );
}

export function DetailActions({ accountId, firm, createDeal, logActivity, seats, plan }: {
  accountId: string; firm: string; createDeal: Verdict; logActivity: Verdict; seats: number; plan: string;
}) {
  const v = useVocab(), dl = v.ac.dlg;
  // Deal types follow the workspace's configuration (restaurant: Table booking, Private party, Catering), not the base vertical's plans.
  const types = v.pl.plans?.length ? v.pl.plans : dl.plans;
  return (
    <>
      <FormDialog v={logActivity} kind="logActivity" accountId={accountId} title="Log activity" description={firm} submit="Log"
        trigger={<Button size="sm"><NotebookPen />Log activity</Button>}>
        <Lbl t="Type"><Select name="kind" defaultValue={dl.logTypes[0]} className={field} options={dl.logTypes.map((k) => ({ value: k, label: k }))} /></Lbl>
        <Lbl t="Notes"><textarea name="notes" className={field + " h-20 py-2"} defaultValue={dl.logNote} /></Lbl>
      </FormDialog>
      <FormDialog v={createDeal} kind="createDeal" accountId={accountId} title={dl.dealTitle} description={firm} submit={dl.dealBtn}
        trigger={<Button size="sm" variant="primary"><FilePlus2 />{dl.dealBtn}</Button>}>
        <div className="grid grid-cols-2 gap-3">
          <Lbl t={dl.plan}><Select name="plan" defaultValue={types.includes(plan) ? plan : types[0]} className={field} options={types.map((p) => ({ value: p, label: p }))} /></Lbl>
          <Lbl t="Value (₹, optional)"><Input name="value" inputMode="numeric" placeholder="e.g. 25000" className={field} /></Lbl>
        </div>
        <input type="hidden" name="seats" value={seats} />
        <Lbl t={dl.closeLbl}><Input name="close" type="date" defaultValue={in30()} className={field} /></Lbl>
      </FormDialog>
    </>
  );
}

/** Expected close defaults to 30 days from today (IST date), never a fixed past date. */
function in30() {
  return new Date(Date.now() + 30 * 864e5).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}
