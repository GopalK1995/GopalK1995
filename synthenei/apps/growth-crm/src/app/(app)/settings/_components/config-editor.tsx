"use client";
// Configuration editor shell: section tabs + provider. Used by Settings -> Configuration (scope "org") and by the
// admin console tenant page (scope "platform", which adds the reason field and the platform-only sections).
import type { ReactNode } from "react";
import { TabList } from "@/components/ui/tabs";
import { usePathname, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";
import { CategoriesSection, BrandingSection, DashboardSection, DataSection, ModulesSection, StagesSection, WordingSection } from "./config-sections";
import { HistorySection, type HistoryRow } from "./config-history";
import { ConfigProvider, inputCls, type ActionRes, type EditorCtx } from "./config-shared";
import type { TenantConfig } from "@/lib/config/types";
import { useEffect, useId, useState } from "react";

/** Server action references (serializable); the editor binds the tenant id and reason. */
export interface RawActions {
  save(tenantId: string, patch: unknown, reason?: string): Promise<ActionRes>;
  reset(tenantId: string, sections: (keyof TenantConfig)[], reason?: string): Promise<ActionRes>;
  rollback(tenantId: string, version: number, reason?: string): Promise<ActionRes>;
}
export type ConfigEditorProps = Omit<EditorCtx, "reason" | "actions"> & { actions: RawActions; history: HistoryRow[]; version: number; extra?: { value: string; label: string; content: ReactNode }[] };

export function ConfigEditor({ history, version, extra = [], actions: raw, ...c }: ConfigEditorProps) {
  const ctx = { ...c, actions: { save: (p: unknown, r?: string) => raw.save(c.tenantId, p, r), reset: (s: (keyof TenantConfig)[], r?: string) => raw.reset(c.tenantId, s, r), rollback: (v: number, r?: string) => raw.rollback(c.tenantId, v, r) } };
  const [reason, setReason] = useState("");
  return (
    <ConfigProvider value={{ ...ctx, reason }}>
      {ctx.scope === "platform" && (
        <div className="mb-4 rounded-md border border-line bg-surface px-4 py-3 shadow-1">
          <label className="flex flex-col gap-1 text-[12px] font-medium text-ink-2">Reason for changes (recorded in the audit log with your name)
            <input value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Owner asked by phone to rename Enquiries to Requests (ticket SUP-204)" className={`${inputCls} h-9 w-full`} />
          </label>
        </div>
      )}
      <SectionNav tabs={[
        // UX2-08: ordered by job (labels, pipeline, targets and hours, dashboard, look and feel, history); a vertical
        // sub-nav on desktop and a wrapping row on small screens, so nothing scrolls sideways or moves under the cursor.
        { value: "wording", label: "Wording", content: <WordingSection /> },
        { value: "stages", label: "Stages", content: <StagesSection /> },
        { value: "categories", label: "Categories", content: <CategoriesSection /> },
        { value: "data", label: "Targets, hours and import", content: <DataSection /> },
        { value: "dashboard", label: "Dashboard", content: <DashboardSection /> },
        { value: "modules", label: "Modules", content: <ModulesSection /> },
        { value: "branding", label: "Branding and fonts", content: <BrandingSection /> },
        ...extra,
        { value: "history", label: "History", content: <HistorySection rows={history} version={version} demoNote={ctx.savedCopy.includes("demo")} /> },
      ]} />
      <p className="mt-3 text-[12px] text-ink-3">{ctx.savedCopy}. Reset to preset puts a section back to the starting template for this tenant's preset.</p>
    </ConfigProvider>
  );
}

/**
 * UX2-01 / UX2-08: section navigation. The selected section is the `section` search param (deep links such as
 * /settings?tab=config&section=data#monthly-target land on the right section and field); falls back to local state
 * where there is no URL (the admin console reuses this editor on its own route, which also has search params).
 */
function SectionNav({ tabs }: { tabs: { value: string; label: string; content: ReactNode }[] }) {
  const sp = useSearchParams(), path = usePathname();
  const id = useId();
  const fromUrl = sp.get("section");
  const [inner, setInner] = useState(tabs.some((t) => t.value === fromUrl) ? fromUrl! : tabs[0].value);
  const current = tabs.find((t) => t.value === (fromUrl && tabs.some((x) => x.value === fromUrl) ? fromUrl : inner)) ?? tabs[0];
  const go = (v: string) => {
    setInner(v);
    const n = new URLSearchParams(sp.toString()); n.set("section", v);
    // Shallow URL update (no server round trip); Next keeps useSearchParams in sync with history.replaceState.
    window.history.replaceState(null, "", `${path}?${n}`);
  };
  useEffect(() => {
    // Hash targets (e.g. #monthly-target) render after the section mounts: scroll and focus once it exists.
    const h = typeof window !== "undefined" ? window.location.hash.slice(1) : "";
    if (!h) return;
    const t = window.setTimeout(() => { const el = document.getElementById(h); if (el) { el.scrollIntoView({ block: "center" }); (el as HTMLElement).focus?.({ preventScroll: true }); } }, 50);
    return () => window.clearTimeout(t);
  }, [current.value]);
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[200px_minmax(0,1fr)]">
      <TabList label="Workspace configuration sections" variant="plain" tabs={tabs} value={current.value} onChange={go} idPrefix={`${id}-tab`} panelId={(v) => `${id}-panel-${v}`}
        className="flex flex-wrap gap-1 border-b border-line pb-2 lg:sticky lg:top-20 lg:flex-col lg:flex-nowrap lg:self-start lg:border-b-0 lg:border-e lg:pb-0 lg:pe-3"
        tabClass={(on) => cn("rounded-sm px-3 py-2 text-start text-[13px] font-medium focus-ring transition-colors", on ? "bg-accent-soft text-ink" : "text-ink-3 hover:bg-paper-2 hover:text-ink")} />
      <div role="tabpanel" id={`${id}-panel-${current.value}`} aria-labelledby={`${id}-tab-${current.value}`} tabIndex={-1} className="min-w-0">{current.content}</div>
    </div>
  );
}
