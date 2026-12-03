import type { Metadata } from "next";
import { BrandTheme } from "@/components/brand/brand-theme";
import { requireActive } from "@/lib/auth/server";
import { loadEnv } from "@/lib/env";
import { Providers, type ShellCtx } from "@/components/shell/providers";
import { BellSlot } from "@/components/collab/bell-slot";
import { AppShell } from "@/components/shell/shell";
import { FONT_STACKS, fontsFor, verticalOf } from "@/lib/vertical";
import { TENANTS, WORKSPACES } from "@/lib/tenancy";
import { getEffectiveConfig } from "@/lib/config/resolve";
import { stageList } from "@/lib/config/types";
import { loadNavObjects } from "./o/_lib/nav";
import { NamespaceProvider } from "@/i18n/section";
import { APP_NS } from "@/i18n/namespaces";
import { stageTones } from "@/lib/config/stage-tone";

/** Signed-in tabs carry the same product name as the shell (the workspace's configured brand). */
export async function generateMetadata(): Promise<Metadata> {
  const { active } = await requireActive();
  const product = active.tenant.product;
  return { title: { default: product, template: `%s · ${product}` } };
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // Wave 1: my_workspaces (inside requireActive). Wave 2, in parallel: tenant_config, authz.my_grants and object_types.
  // requireActive and getEffectiveConfig are request-cached, so the repeat calls below cost nothing.
  const [{ session, active }, objects] = await Promise.all([requireActive(), loadNavObjects()]);
  const cfg = await getEffectiveConfig(active.tenant.id);
  const workspaces = session.platformAdmin ? [{ ws: active.ws.id, role: active.role }] : session.memberships;
  const ctx: ShellCtx = {
    uid: session.uid, name: session.name, email: session.email, demo: session.demo, sample: session.demo || !loadEnv().dataSourceSupabase, platformAdmin: session.platformAdmin, role: active.role,
    ws: { id: active.ws.id, name: active.ws.name, region: active.ws.region },
    tenant: { id: active.tenant.id, name: active.tenant.name, product: active.tenant.product, hue: active.tenant.hue, monogram: active.tenant.monogram, vertical: verticalOf(active.tenant), workspaceCount: active.options ? active.options.filter((o) => o.tenant.id === active.tenant.id).length : WORKSPACES.filter((w) => w.tenantId === active.tenant.id).length, isPrimaryOwner: active.tenant.primaryOwnerId === session.uid, config: active.tenant.config, stageOrder: { lead: stageList(cfg.stages.lead), deal: stageList(cfg.stages.deal) }, stageTone: { lead: stageTones(cfg, "lead"), deal: stageTones(cfg, "deal") } },
    workspaces: active.options ? active.options.map((o) => ({ id: o.ws.id, name: o.ws.name, tenantId: o.tenant.id, tenantName: o.tenant.name, monogram: o.tenant.monogram, role: o.role })) : workspaces.flatMap((m) => { // demo fixture only: real sessions always carry active.options
      const w = WORKSPACES.find((x) => x.id === m.ws), t = w && TENANTS.find((x) => x.id === w.tenantId);
      return w && t ? [{ id: w.id, name: w.name, tenantId: t.id, tenantName: t.name, monogram: t.monogram, role: m.role }] : [];
    }),
    support: active.support ? { mode: active.support.mode, reason: active.support.reason, admin: active.support.admin, endsAt: active.support.endsAt } : null,
    objects,
  };
  const f = fontsFor(active.tenant); // keys from the allow-list only; stacks are constants
  const fonts = `${FONT_STACKS[f.body] ? `--font-ui:${FONT_STACKS[f.body]};` : ""}${FONT_STACKS[f.heading] ? `--font-heading:${FONT_STACKS[f.heading]};` : ""}`;
  return (
    <>
      <BrandTheme hue={active.tenant.hue} extra={fonts} />
      <NamespaceProvider ns={APP_NS}><Providers session={ctx}><AppShell bell={<BellSlot />}>{children}</AppShell></Providers></NamespaceProvider>
    </>
  );
}
