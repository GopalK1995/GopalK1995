"use client";
// Create a lead (enquiry in hospitality). "Saved" only after the server commit; field errors come from the zod issues.
import { FormField } from "@/components/fields/form-field";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Gate } from "@/components/ui/gate";
import { toastResult } from "@/components/ui/toast";
import { useVocab } from "@/components/shell/providers";
import { lt } from "../_lib/strings";
import { field } from "../_lib/sales";
import { createLead } from "../actions";
import { createLeadSchema } from "../_lib/schemas";
import { Input } from "@/components/ui/form";
import { Select } from "@/components/ui/controls";

type FieldProps = { k: string; label: string; name: string; issue?: string } & React.InputHTMLAttributes<HTMLInputElement>;
export function firstIssues(issues: { path: PropertyKey[]; message: string }[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of issues) { const k = String(i.path[0] ?? ""); if (k && !(k in out)) out[k] = i.message; }
  return out;
}
function F({ k, label, name, issue, ...p }: FieldProps) {
  return (
    <label className="block"><span className="mb-1 block text-[12px] font-medium text-ink-2">{label}{p.required && <><span className="text-danger" aria-hidden> *</span><span className="sr-only"> (required)</span></>}</span>
      <Input name={name} className={field} aria-invalid={!!issue} aria-describedby={issue ? `cl-${k}` : undefined} {...p} />
      {issue && <span id={`cl-${k}`} className="mt-1 block text-[12px] text-danger">{issue}</span>}</label>
  );
}

export function CreateLead({ owners, cities = [] }: { owners: { id: string; name: string }[]; cities?: string[] }) {
  const t = lt(useVocab());
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [issues, setIssues] = useState<Record<string, string>>({});
  const close = () => { setOpen(false); setErr(null); setIssues({}); };
  const submit = (f: FormData) => start(async () => {
    const owner = String(f.get("ownerId") ?? "");
    const input = {
      fullName: String(f.get("fullName") ?? ""), roleTitle: String(f.get("roleTitle") ?? ""), firmName: String(f.get("firmName") ?? ""),
      email: String(f.get("email") ?? ""), phone: String(f.get("phone") ?? ""), city: String(f.get("city") ?? ""), ownerId: owner || null,
    };
    // Same schema as the server: mistakes show next to the field without a round trip. The server still validates (never trust the client).
    const local = createLeadSchema.safeParse(input);
    if (!local.success) { setErr(null); setIssues(firstIssues(local.error.issues)); return; }
    setIssues({});
    const r = await createLead(input);
    if (!r.ok) { setErr(r.message); setIssues(Object.fromEntries((r.issues ?? []).map((i) => [i.path, i.message]))); return; }
    toastResult(r); close(); router.refresh();
  });
  return (
    <>
      <Gate can="workLeads" showDisabled visibleReason reason={t("deniedCreate")}><Button variant="primary" onClick={() => setOpen(true)} data-cy="create-lead"><Plus />{t("create.open")}</Button></Gate>
      <Dialog open={open} onOpenChange={(o) => !o && close()}>
        <DialogContent title={t("create.title")} description={t("create.desc")}>
          <form className="space-y-3" action={submit}>
            <F k="fullName" name="fullName" label={t("create.name")} issue={issues.fullName} required maxLength={120} />
            <div className="grid grid-cols-2 gap-3">
              <F k="roleTitle" name="roleTitle" label={t("create.role")} issue={issues.roleTitle} maxLength={120} />
              <F k="firmName" name="firmName" label={t("create.firm")} issue={issues.firmName} maxLength={160} />
              <FormField name="phone" type="phone" label={t("create.phone")} error={issues.phone} maxLength={20} />
              <FormField name="email" type="email" label={t("create.email")} error={issues.email} maxLength={200} />
              <F k="city" name="city" label={t("create.city")} issue={issues.city} maxLength={80} list="cl-cities" autoComplete="off" />
              <label className="block"><span className="mb-1 block text-[12px] font-medium text-ink-2">{t("create.owner")}</span>
                <Select name="ownerId" className={field} defaultValue="" options={[{ value: "", label: "You" }, ...owners.map((o) => ({ value: o.id, label: o.name }))]} /></label>
            </div>
            {err && <p role="alert" className="text-[12px] text-danger">{err}</p>}
            <div className="flex justify-end gap-2 pt-1"><Button type="button" variant="ghost" onClick={close}>Cancel</Button><Button type="submit" variant="primary" disabled={pending}>{pending ? t("create.saving") : t("create.submit")}</Button></div>
            <datalist id="cl-cities">{cities.map((c) => <option key={c} value={c} />)}</datalist>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
