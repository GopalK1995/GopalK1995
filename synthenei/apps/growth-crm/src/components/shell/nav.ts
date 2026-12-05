import {
  AddressBook, BellRinging, Buildings, CalendarCheck, ChartLineUp, ChatsCircle, CreditCard, Crosshair, Cube, Database, EnvelopeSimple, FileLock, FlowArrow, Gear, Kanban, Key, Layout, ListChecks, ListPlus, Megaphone, Plugs, Scroll, ShareNetwork, ShieldCheck, SquaresFour, Star, Tray, UploadSimple, Users, WebhooksLogo,
} from "@phosphor-icons/react/dist/ssr";
import type { ComponentType } from "react";
type LucideIcon = ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" | "false" }>;
import type { Role } from "@/lib/data/types";
import { isModuleEnabled, moduleForPath, type Vertical, type Vocab } from "@/lib/vertical";
import { accessFor, SETTINGS_TABS } from "@/lib/auth/roles";
import { pageOpensFor } from "@/lib/authz/page-gate";
import { SYSTEM_ROLES } from "@/lib/authz/catalog/system-roles";
import { iconFor } from "@/lib/layouts/icons";

export type NavItem = { href: string; label: string; icon: LucideIcon; badge?: string; /** Extra permission the role must hold (same key the route asserts). Hidden when missing. */ perm?: string; /** Not in the legacy page matrix: shown on `perm` alone. */ permOnly?: boolean };
/**
 * AUD-046. One name per concept (Home, Access, Audience, the workspace name) and four short groups: daily work first, then data, then Admin.
 * The twelve configuration pages that used to crowd the sidebar live in SETTINGS_NAV and are reached from /settings ("All settings"); no route moved.
 * Notifications live behind the header bell and the user menu (Notification settings), not in the sidebar.
 */
export const NAV: { group: string; items: NavItem[] }[] = [
  { group: "Today", items: [{ href: "/", label: "Home", icon: SquaresFour }, { href: "/sales", label: "My day", icon: CalendarCheck }, { href: "/inbox", label: "Inbox", icon: Tray }, { href: "/tasks", label: "Tasks", icon: ListChecks }, { href: "/ai", label: "Copilot", icon: ChatsCircle }] },
  { group: "Sell", items: [
    { href: "/leads", label: "Leads", icon: Users }, { href: "/contacts", label: "Contacts", icon: AddressBook }, { href: "/accounts", label: "Law firms", icon: Buildings }, { href: "/pipeline", label: "Pipeline", icon: Kanban },
  ] },
  { group: "Market", items: [{ href: "/campaigns", label: "Campaigns", icon: Megaphone }, { href: "/audience", label: "Audience", icon: Crosshair }, { href: "/analytics", label: "Web analytics", icon: ChartLineUp }, { href: "/analytics/social", label: "Social", icon: ShareNetwork, perm: "analytics.read", permOnly: true }, { href: "/inbox/reviews", label: "Reviews", icon: Star, perm: "inbox.read", permOnly: true }] },
  { group: "Data", items: [{ href: "/import", label: "Import", icon: UploadSimple, perm: "leads.import", permOnly: true }, { href: "/data-health", label: "Data health", icon: Database }, { href: "/integrations", label: "Integrations", icon: Plugs }] },
  { group: "Admin", items: [{ href: "/settings", label: "Settings", icon: Gear },
    { href: "/settings/roles", label: "Access", icon: ShieldCheck, perm: "members.manage" },
    { href: "/settings/audit", label: "Audit log", icon: Scroll, perm: "audit.read" }] },
];

/** Configuration pages, listed on /settings instead of in the sidebar. Same permissions as before. */
export const SETTINGS_NAV: NavItem[] = [
  { href: "/settings/notifications", label: "Notification settings", icon: BellRinging },
  { href: "/settings/billing", label: "Billing", icon: CreditCard, perm: "billing.read", permOnly: true },
  { href: "/settings/api-keys", label: "API keys", icon: Key, perm: "api_keys.manage" },
  { href: "/settings/webhooks", label: "Webhooks", icon: WebhooksLogo, perm: "webhooks.manage" },
  { href: "/settings/pipelines", label: "Pipelines", icon: FlowArrow, perm: "pipelines.manage" },
  { href: "/settings/email", label: "Email sending", icon: EnvelopeSimple, perm: "integrations.manage" },
  { href: "/settings/privacy", label: "Privacy requests", icon: FileLock, perm: "privacy.fulfil" },
  { href: "/settings/fields", label: "Custom fields", icon: ListPlus, perm: "fields.manage" },
  { href: "/settings/objects", label: "Custom objects", icon: Cube, perm: "objects.manage" },
  { href: "/settings/layouts", label: "Layouts", icon: Layout, perm: "layouts.manage" },
];

/**
 * AUD-126. The one Settings menu: five sections, every configuration job in exactly one place. It is the single left menu of the /settings layout.
 * Items are looked up from SETTINGS_NAV / NAV by path so permissions stay identical; the three that live inside the /settings page itself carry a `tab`.
 */
export type SettingsSectionKey = "workspace" | "team" | "integrations" | "privacy" | "billing";
export type SettingsMenuItem = NavItem & { /** Rendered inside /settings?tab=<tab>; shown when the role's SETTINGS_TABS include it. */ tab?: string; /** Hidden when the role holds this permission: the richer page replaces the tab. */ unless?: string };
export const SETTINGS_SECTIONS: { key: SettingsSectionKey; label: string; hrefs: string[] }[] = [
  { key: "workspace", label: "Workspace", hrefs: ["/settings?tab=config", "/settings/pipelines", "/settings?tab=pipeline", "/settings/fields", "/settings/objects", "/settings/layouts", "/settings/notifications"] },
  { key: "team", label: "Team", hrefs: ["/settings/roles", "/settings/audit"] },
  { key: "integrations", label: "Integrations", hrefs: ["/integrations", "/settings/email", "/settings/api-keys", "/settings/webhooks"] },
  { key: "privacy", label: "Privacy", hrefs: ["/settings?tab=privacy", "/settings/privacy"] },
  { key: "billing", label: "Billing", hrefs: ["/settings/billing"] },
];
const TAB_ITEMS: Record<string, SettingsMenuItem> = {
  "/settings?tab=config": { href: "/settings?tab=config", label: "Workspace configuration", icon: Gear, tab: "config" },
  "/settings?tab=pipeline": { href: "/settings?tab=pipeline", label: "Deal stages", icon: FlowArrow, tab: "pipeline", unless: "pipelines.manage" },
  "/settings?tab=privacy": { href: "/settings?tab=privacy", label: "Consent log and retention", icon: FileLock, tab: "privacy" },
};
const MENU_LABEL: Record<string, string> = { "/integrations": "Connected apps", "/settings/roles": "Members and roles", "/settings/privacy": "Privacy requests" };
const menuItem = (href: string): SettingsMenuItem | null => {
  const base = TAB_ITEMS[href] ?? [...SETTINGS_NAV, ...NAV.flatMap((g) => g.items)].find((i) => i.href === href);
  return base ? { ...base, label: MENU_LABEL[href] ?? base.label } : null;
};
export type SettingsMenuSection = { key: SettingsSectionKey; label: string; items: SettingsMenuItem[] };
/** The sections and items this role may open, empty sections dropped. Same permission rules as the old "All settings" list. */
export function settingsMenuFor(role: Role, tenant?: { id?: string; vertical?: Vertical }): SettingsMenuSection[] {
  const pass = visible(role, tenant);
  return SETTINGS_SECTIONS.map((s) => ({
    key: s.key, label: s.label,
    items: s.hrefs.map(menuItem).filter((i): i is SettingsMenuItem => !!i).filter((i) => {
      if (i.tab) return SETTINGS_TABS[role].includes(i.tab) && !(i.unless && holds(role, i.unless));
      return pass(i);
    }),
  })).filter((s) => s.items.length);
}
/** Where /settings opens for a role: the first menu item that is a real page, never an empty stub. */
export const settingsLanding = (role: Role, tenant?: { id?: string; vertical?: Vertical }): string | null => settingsMenuFor(role, tenant)[0]?.items[0]?.href ?? null;

/** An enabled custom object the viewer may read, resolved on the server (label already in the viewer's language, icon from the allow-list). */
export type NavObject = { key: string; label: string; icon: string };
export const OBJECTS_GROUP = "Records";
// A link is shown only when the route opens for the role: the page matrix lets it through (accessFor), the role holds the extra permission, and the page's own in-page gate (authz/page-gate.ts) would not show its denied state. ui-matrix.test.ts proves it against the real middleware.
const holds = (role: Role, perm?: string) => !perm || !!SYSTEM_ROLES.find((r) => r.key === role)?.grants[perm];
const visible = (role: Role, tenant?: { id?: string; vertical?: Vertical }) => (i: NavItem) => (i.permOnly || accessFor(role, i.href)) && holds(role, i.perm) && pageOpensFor(role, i.href) && (!tenant || !moduleForPath(i.href) || isModuleEnabled(tenant, moduleForPath(i.href)!));
/** The configuration pages this role may open (the "All settings" list). */
export const settingsLinksFor = (role: Role, tenant?: { id?: string; vertical?: Vertical }) => SETTINGS_NAV.filter(visible(role, tenant));
export const navFor = (role: Role, tenant?: { id?: string; vertical?: Vertical }, objects: NavObject[] = []) => {
  const groups = NAV.map((g) => ({ ...g, items: g.items.filter(visible(role, tenant)) })).filter((g) => g.items.length);
  // Custom objects were filtered on the server by obj:<key>.read; they sit between the work groups and Admin.
  if (!objects.length) return groups;
  const group = { group: OBJECTS_GROUP, items: objects.map((o): NavItem => ({ href: `/o/${o.key}`, label: o.label, icon: iconFor(o.icon) })) };
  const at = groups.findIndex((g) => g.group === "Admin");
  return at < 0 ? [...groups, group] : [...groups.slice(0, at), group, ...groups.slice(at)];
};
/** Five bottom-bar items per role on mobile. */
const MOBILE: Record<Role, string[]> = {
  owner: ["/", "/pipeline", "/leads", "/campaigns", "/settings"],
  sales_manager: ["/", "/pipeline", "/leads", "/tasks", "/sales"],
  sales_rep: ["/sales", "/leads", "/pipeline", "/inbox", "/tasks"],
  marketing: ["/campaigns", "/audience", "/analytics", "/leads", "/integrations"],
  data: ["/data-health", "/integrations", "/leads", "/accounts", "/settings"],
  viewer: ["/", "/pipeline", "/campaigns", "/analytics", "/accounts"],
};
export const mobileNavFor = (role: Role, tenant?: { id?: string; vertical?: Vertical }) => MOBILE[role].filter((h) => !tenant || !moduleForPath(h) || isModuleEnabled(tenant, moduleForPath(h)!)).map((h) => NAV.flatMap((g) => g.items).find((i) => i.href === h)!).filter(Boolean).filter(visible(role, tenant));
export const isActive = (href: string, path: string) => (href === "/" || href === "/settings" ? path === href : (path === href || path.startsWith(href + "/")) && !(href === "/inbox" && path.startsWith("/inbox/reviews")));

/** Message keys (shell.nav.*) for the static nav. Custom-object entries and unknown labels have no key and render as given. */
export const NAV_ITEM_KEYS: Record<string, string> = {
  "/": "home", "/sales": "myDay", "/leads": "leads", "/import": "import", "/pipeline": "pipeline", "/contacts": "contacts", "/accounts": "lawFirms", "/inbox": "inbox", "/tasks": "tasks",
  "/campaigns": "campaigns", "/audience": "audience", "/analytics": "webAnalytics", "/analytics/social": "social", "/inbox/reviews": "reviews", "/ai": "copilot", "/integrations": "integrations", "/data-health": "dataHealth",
  "/settings": "settings", "/settings/notifications": "notificationSettings", "/settings/roles": "access", "/settings/audit": "auditLog", "/settings/billing": "billing", "/settings/api-keys": "apiKeys",
  "/settings/webhooks": "webhooks", "/settings/pipelines": "pipelines", "/settings/email": "emailSending", "/settings/privacy": "privacyRequests", "/settings/fields": "customFields", "/settings/objects": "customObjects", "/settings/layouts": "layouts",
};
export const NAV_GROUP_KEYS: Record<string, string> = { Today: "today", Sell: "sell", Market: "market", Data: "data", Admin: "admin", [OBJECTS_GROUP]: "records" };
/** A translator for the "shell" namespace (next-intl's useTranslations("shell") or getT("shell")). Optional: without it labels stay English. */
export type ShellT = (key: string, values?: Record<string, string | number>) => string;

/**
 * Vocabulary-aware, locale-aware nav label. A tenant vocabulary that renames the entry (e.g. "Enquiries" for Leads) wins in every language,
 * because vocabulary is tenant-authored; otherwise the label comes from messages so Tamil users see Tamil.
 */
export const navLabel = (v: Vocab, it: NavItem, t?: ShellT) => {
  const vocab = it.href === "/leads" ? v.nav.leads : it.href === "/accounts" ? v.nav.accounts : it.label;
  const key = NAV_ITEM_KEYS[it.href];
  return t && key && vocab === it.label ? t(`nav.item.${key}`) : vocab;
};
export const navGroup = (v: Vocab, g: string, t?: ShellT) => {
  const vocab = g === "Sell" ? v.nav.sell : g;
  const key = NAV_GROUP_KEYS[g];
  return t && key && vocab === g ? t(`nav.group.${key}`) : vocab;
};
export const navBadge = (badge: string, t?: ShellT) => (t && badge === "Showcase" ? t("nav.badge.showcase") : badge);
