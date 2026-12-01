import { requireActive } from "@/lib/auth/server";
import { settingsMenuFor } from "@/components/shell/nav";
import { SettingsMenu } from "./_components/settings-menu";

/** AUD-126: one left menu (Workspace, Team, Integrations, Privacy, Billing) for every page under /settings. The menu is built on the server from the role's permissions. */
export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const { active } = await requireActive();
  const sections = settingsMenuFor(active.role, active.tenant).map((s) => ({ key: s.key, label: s.label, items: s.items.map((i) => ({ href: i.href, label: i.label, tab: i.tab ?? null })) }));
  if (!sections.length) return <>{children}</>;
  return (
    <div className="md:grid md:grid-cols-[13.5rem_minmax(0,1fr)] md:gap-8">
      <SettingsMenu sections={sections} />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
