"use client";
// Tenant default language (AUD-143). Applies to members who have no language cookie and no profile language; everyone can still
// switch for themselves. Stored in tenant_config (branding.defaultLanguage) through the normal permission-checked saveConfig path.
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { toastResult } from "@/components/ui/toast";
import { useSession } from "@/components/shell/providers";
import { can } from "@/lib/auth/roles";
import { LOCALES, tamilUiEnabled, type Locale } from "@/i18n/config";
import { saveConfig } from "./config-actions";

const NAME: Record<Locale, string> = { en: "English", ta: "தமிழ் (Tamil)" };

export function DefaultLanguageCard({ tenantId, current }: { tenantId: string; current: Locale | null }) {
  const { role, support, tenant } = useSession();
  const editable = !support && can("branding", { role, support }) && tenant.isPrimaryOwner;
  const [value, setValue] = useState<Locale | "">(current ?? "");
  const [saved, setSaved] = useState<Locale | "">(current ?? "");
  const [pending, start] = useTransition();
  const options = LOCALES.filter((l) => l !== "ta" || tamilUiEnabled());
  const save = () => start(async () => {
    if (!value) return;
    const r = await saveConfig(tenantId, { branding: { defaultLanguage: value } });
    if (r.ok) setSaved(value);
    toastResult(r);
  });
  return (
    <Card className="lg:col-span-12">
      <CardHeader title="Default language" sub="Used for members who have not picked a language themselves" />
      <CardBody>
        <fieldset disabled={!editable} className="flex flex-wrap items-end gap-3 disabled:opacity-100">
          <label className="flex flex-col gap-1 text-[12px] font-medium text-ink-2">Language
            <select value={value} onChange={(e) => setValue(e.target.value as Locale)} className="h-9 rounded-sm border border-field-line bg-surface px-2.5 text-[13px] text-ink focus-ring focus:border-ring disabled:bg-paper-2 disabled:text-ink-2">
              <option value="" disabled>Follow each member's browser</option>
              {options.map((l) => <option key={l} value={l}>{NAME[l]}</option>)}
            </select>
          </label>
          <Button variant="primary" disabled={!editable || !value || value === saved || pending} onClick={save}>{pending ? "Saving" : "Save language"}</Button>
        </fieldset>
        {!editable && <p className="mt-2 text-[12px] text-ink-3">Only the tenant's primary owner can change this.</p>}
      </CardBody>
    </Card>
  );
}
