"use client";
// Review-step attestation for consent columns (AUD-099). Unticked (the default) means consent values in the file are ignored.
import { useId } from "react";
import { useTranslations } from "next-intl";

export interface AttestState { confirmed: boolean; source: string; date: string; wording: string }
export const EMPTY_ATTEST: AttestState = { confirmed: false, source: "", date: "", wording: "" };

const field = "w-full rounded-control border border-field-line bg-surface px-2 text-13 text-ink";

export function ConsentAttest({ value, onChange, incomplete, today, max }: { value: AttestState; onChange: (v: AttestState) => void; incomplete: boolean; today: string; max: { source: number; wording: number } }) {
  const t = useTranslations("imports");
  const id = useId();
  const set = (patch: Partial<AttestState>) => onChange({ ...value, ...patch });
  return (
    <fieldset className="space-y-2 rounded-chip border border-line p-3 text-13" data-testid="import-attest">
      <legend className="px-1 text-12 font-medium text-ink-2">{t("attestTitle")}</legend>
      <p className="text-12 text-ink-3">{t("attestIntro")}</p>
      <label className="flex items-start gap-2 text-ink"><input type="checkbox" data-testid="import-attest-confirm" checked={value.confirmed} onChange={(e) => set({ confirmed: e.target.checked })} className="mt-0.5 accent-[var(--accent)]" />{t("attestConfirm")}</label>
      {value.confirmed && (
        <div className="space-y-2">
          <label className="block"><span className="mb-1 block text-12 text-ink-2">{t("attestSource")}</span>
            <input data-testid="import-attest-source" className={`${field} h-8`} maxLength={max.source} value={value.source} onChange={(e) => set({ source: e.target.value })} aria-describedby={incomplete ? `${id}-miss` : undefined} /></label>
          <label className="block"><span className="mb-1 block text-12 text-ink-2">{t("attestDate")}</span>
            <input data-testid="import-attest-date" type="date" className={`${field} h-8`} max={today} min="2000-01-01" value={value.date} onChange={(e) => set({ date: e.target.value })} /></label>
          <label className="block"><span className="mb-1 block text-12 text-ink-2">{t("attestWording")}</span>
            <textarea data-testid="import-attest-wording" className={`${field} py-1`} rows={3} maxLength={max.wording} value={value.wording} onChange={(e) => set({ wording: e.target.value })} /></label>
          {incomplete && <p id={`${id}-miss`} role="status" className="text-12 text-warn-ink">{t("attestMissing")}</p>}
        </div>
      )}
    </fieldset>
  );
}
