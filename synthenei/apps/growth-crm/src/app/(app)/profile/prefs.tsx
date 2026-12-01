"use client";
import { fieldCls } from "@/components/ui/field-styles";
import { useVocab } from "@/components/shell/providers";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { LanguageSelect } from "@/components/shell/language-switcher";
import { Input } from "@/components/ui/form";

const field = fieldCls;
export function Prefs({ name, email }: { name: string; email: string }) {
  const nt = useVocab().st.notify;
  const [notify, setNotify] = useState({ sla: true, demo: true, digest: false });
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); toast("Profile saved", "Demo: preferences are not stored."); }}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="block"><span className="mb-1 block text-[12px] font-medium text-ink-2">Full name</span><Input name="name" autoComplete="name" className={field} defaultValue={name} /></label>
        <label className="block"><span className="mb-1 block text-[12px] font-medium text-ink-2">Email</span><Input name="email" type="email" autoComplete="email" className={field + " bg-paper-2 text-ink-3"} defaultValue={email} readOnly aria-readonly="true" /></label>
        <label className="block"><span className="mb-1 block text-[12px] font-medium text-ink-2">Mobile (for WhatsApp alerts)</span><Input name="mobile" type="tel" autoComplete="tel" className={field} defaultValue="+91 98xxx xx214" /></label>
        <LanguageSelect />
      </div>
      <fieldset className="rounded-md border border-line p-3">
        <legend className="px-1 text-[12px] font-medium text-ink-2">Notify me</legend>
        {([["sla", nt.sla], ["demo", nt.demo], ["digest", nt.digest]] as const).map(([k, label]) => (
          <label key={k} className="flex items-center gap-2.5 py-1.5 text-[13px] text-ink">
            <input type="checkbox" className="size-6 accent-[var(--accent)]" checked={notify[k]} onChange={(e) => setNotify((n) => ({ ...n, [k]: e.target.checked }))} />{label}
          </label>
        ))}
      </fieldset>
      <div className="flex justify-end"><Button type="submit" variant="primary">Save profile</Button></div>
    </form>
  );
}
