"use client";
// "New deal" on /pipeline: without it a workspace with no converted lead could not start its pipeline.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/form";
import { toastResult } from "@/components/ui/toast";
import { createDeal } from "../actions";
import { field } from "../../leads/_lib/sales";

const label = "mb-1 block text-[12px] font-medium text-ink-2";

export function NewDeal({ noun, pipeline }: { noun: string; pipeline: string | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <>
      <Button size="sm" variant="primary" onClick={() => { setErr(null); setOpen(true); }}><Plus />New {noun}</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title={`New ${noun}`} description="It starts in the first stage, owned by you.">
          <form noValidate className="space-y-3" onSubmit={(e) => {
            e.preventDefault(); const f = new FormData(e.currentTarget);
            const name = String(f.get("name") ?? "").trim(), value = String(f.get("value") ?? "").trim();
            if (name.length < 2) { setErr("Enter a name of at least 2 characters."); return; }
            start(async () => {
              const r = await createDeal({ name, value: value === "" ? null : Number(value), close: String(f.get("close") ?? ""), pipeline });
              if (!r.ok) { setErr(r.message); return; }
              toastResult(r); setOpen(false); router.refresh();
            });
          }}>
            <label className="block"><span className={label}>Name</span><Input name="name" maxLength={200} className={field} /></label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block"><span className={label}>Value in rupees (optional)</span><Input name="value" type="number" min={0} className={field} /></label>
              <label className="block"><span className={label}>Expected close (optional)</span><Input name="close" type="date" className={field} /></label>
            </div>
            {err && <p role="alert" className="text-[12px] text-danger">{err}</p>}
            <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" variant="primary" disabled={pending}>Add {noun}</Button></div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
