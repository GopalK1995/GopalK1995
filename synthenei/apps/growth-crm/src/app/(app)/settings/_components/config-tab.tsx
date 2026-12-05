// Settings -> Configuration (server component): resolves the effective config, the viewer's per-section access
// and the history, then hands plain data to the client editor. Writes go through ./config-actions.
import { requireActive } from "@/lib/auth/server";
import { getEffectiveConfig, getStore, getStored } from "@/lib/config/resolve";
import { brandDefaults } from "@/lib/config/resolve-pure";
import { moduleLocks, sectionAccess, SECTION_LABEL, type Actor } from "@/lib/config/permissions";
import { presetConfig } from "@/lib/config/presets";
import { historyFor } from "@/lib/config/apply";
import type { HistoryEntry } from "@/lib/config/store";
import type { Section } from "@/lib/config/types";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ConfigEditor } from "./config-editor";
import { resetConfig, rollbackConfig, saveConfig } from "./config-actions";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const j = (x: unknown) => JSON.stringify(x ?? null);

/** UX2-16: which sections a version changed, from its overrides vs the previous version's (the database history has no section list). */
export function sectionsBetween(cur: HistoryEntry["overrides"], prev: HistoryEntry["overrides"] | undefined): Section[] {
  const a = (prev ?? {}) as Record<string, Record<string, unknown> | undefined>, b = cur as Record<string, Record<string, unknown> | undefined>;
  const out: Section[] = [];
  const d = (s: Section, x: unknown, y: unknown) => { if (j(x) !== j(y) && !out.includes(s)) out.push(s); };
  d("preset", a.preset, b.preset); d("vocabulary", a.vocabulary, b.vocabulary); d("stages", [a.stages, a.pipelines], [b.stages, b.pipelines]);
  d("taxonomies", a.taxonomies, b.taxonomies); d("modules", a.modules, b.modules); d("modulesLock", a.modulesLocked, b.modulesLocked);
  d("verticalFeatures", a.features, b.features); d("branding", a.branding, b.branding);
  d("dashboard", [a.dashboard?.kpiTiles, a.dashboard?.charts], [b.dashboard?.kpiTiles, b.dashboard?.charts]); d("tileCatalogue", a.dashboard?.catalogueExtra, b.dashboard?.catalogueExtra);
  d("targets", [a.data?.slaHours, a.data?.targetPerRepMonthly, a.data?.businessHours], [b.data?.slaHours, b.data?.targetPerRepMonthly, b.data?.businessHours]);
  d("dataSample", a.data?.sampleData, b.data?.sampleData);
  const rest = (o?: Record<string, unknown>) => { if (!o) return null; const { slaHours: _s, targetPerRepMonthly: _t, businessHours: _b, sampleData: _d, ...r } = o; return r; };
  d("dataImport", rest(a.data), rest(b.data));
  return out;
}

/** UX2-16: user ids in history become names (profiles are readable to members under RLS); "service" means a system write. */
async function namesFor(ids: string[]): Promise<Map<string, string>> {
  const m = new Map<string, string>();
  const uuids = [...new Set(ids.filter((x) => UUID.test(x)))];
  if (!uuids.length) return m;
  try {
    const sb = await createSupabaseServerClient();
    if (!sb) return m;
    const { data } = await sb.from("profiles").select("id, full_name, email").in("id", uuids);
    for (const p of (data as { id: string; full_name: string | null; email: string | null }[] | null) ?? []) m.set(p.id, p.full_name || p.email?.split("@")[0] || "A team member");
  } catch { /* names are best effort */ }
  return m;
}

export async function ConfigTab() {
  const { session, active } = await requireActive();
  const t = active.tenant.id;
  const [cfg, stored, store, hist] = await Promise.all([getEffectiveConfig(t), getStored(t), getStore(), historyFor(t)]);
  const actor: Actor = { kind: "org", uid: session.uid, name: session.name, role: active.role, tenantId: t, isPrimaryOwner: active.tenant.primaryOwnerId === session.uid, support: active.support ? { mode: active.support.mode } : null };
  const brand = brandDefaults(t);
  const names = await namesFor(hist.map((h) => h.by));
  const who = (by: string) => names.get(by) ?? (by === "service" ? "System (platform)" : UUID.test(by) ? "A former member" : by);
  return (
    <ConfigEditor scope="org" tenantId={t} base={cfg} preset={presetConfig(cfg.preset, brand)} savedCopy={store.savedCopy} version={stored.version}
      access={sectionAccess(actor, t)} moduleLocks={moduleLocks(cfg, brand)}
      history={hist.map((h, i) => {
        const secs = h.sections.length ? h.sections : sectionsBetween(h.overrides, hist[i + 1]?.overrides);
        const summary = secs.length ? `Changed ${secs.map((s) => SECTION_LABEL[s].toLowerCase()).join(", ")}` : i === hist.length - 1 ? "First saved configuration" : "Saved with no visible change";
        return { version: h.version, at: h.at, by: who(h.by), actor: h.actorLabel, reason: h.reason, summary };
      })}
      actions={{ save: saveConfig, reset: resetConfig, rollback: rollbackConfig }} />
  );
}
