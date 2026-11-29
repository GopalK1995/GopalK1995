// Page and module maps (CONTRACTS C3.2). Pure data.
export const PAGE_PERMISSION: Record<string, string> = {
  "/": "dashboard.read", "/sales": "myday.read", "/leads": "leads.read", "/pipeline": "deals.read", "/accounts": "accounts.read",
  "/contacts": "contacts.read", "/campaigns": "campaigns.read", "/audience": "segments.read", "/analytics": "analytics.read",
  "/inbox": "inbox.read", "/tasks": "tasks.read", "/ai": "ai.use", "/integrations": "integrations.read",
  "/data-health": "data_health.read", "/settings": "settings.read",
  // Pages added after the legacy matrix. Longest prefix wins, so these are stricter than "/settings". Each page also asserts its own permission.
  "/import": "leads.import",
  "/settings/pipelines": "pipelines.manage", "/settings/objects": "objects.manage", "/settings/layouts": "layouts.manage",
  "/settings/fields": "fields.manage", "/settings/email": "integrations.manage", "/settings/privacy": "privacy.fulfil",
  "/settings/billing": "billing.read",
  // AUD-154: the pages below assert their own permission in their loader (webhooks/_lib/view.ts, api-keys/_lib/view.ts, roles/_lib/view.ts, OrgAuditPanel) but were
  // missing here, so the "/settings" prefix (settings.read) stood in for them and the matrix, the nav and the 403 page could not name the real requirement.
  "/settings/api-keys": "api_keys.manage", "/settings/webhooks": "webhooks.manage", "/settings/roles": "members.manage", "/settings/audit": "audit.read",
};
/** Pages open to every signed-in role (personal pages). /settings/notifications holds each person's own preferences; rules inside it need notifications.manage. */
export const ALWAYS_ALLOWED_PAGES = ["/notifications", "/profile", "/forbidden", "/onboarding", "/settings/notifications"];
/**
 * PAGE_PERMISSION keys whose page (or download handler) really asserts that permission and shows a denied state / refuses, on top of the
 * middleware's page matrix. The other keys only describe the page for the 403 explanation: /contacts, for one, renders a masked state for a
 * viewer instead of denying. Verified both ways against the page source by __tests__/ui-matrix.test.ts, so a new gate cannot be missed.
 */
export const PAGE_GATED_KEYS: readonly string[] = [
  "/import", "/settings/pipelines", "/settings/objects", "/settings/layouts", "/settings/fields", "/settings/email", "/settings/privacy", "/settings/billing",
  "/settings/api-keys", "/settings/webhooks", "/settings/roles", "/settings/audit",
];
/** Pages that also require a system role (the permission alone is not enough). The breach register is for owners only (privacy/_lib/view.ts loadBreaches). */
export const PAGE_ROLE_ONLY: Record<string, readonly string[]> = { "/settings/privacy/breaches": ["owner"] };

/** Permission required to open a page, `null` = always allowed, `undefined` = unknown page (default deny). */
export function pagePermission(pathname: string): string | null | undefined {
  if (ALWAYS_ALLOWED_PAGES.some((p) => pathname === p || pathname.startsWith(p + "/"))) return null;
  const om = /^\/o\/([a-z0-9_-]+)/.exec(pathname);
  if (om) return `obj:${om[1]}.read`;
  if (pathname === "/") return PAGE_PERMISSION["/"];
  const key = Object.keys(PAGE_PERMISSION).filter((k) => k !== "/" && (pathname === k || pathname.startsWith(k + "/"))).sort((a, b) => b.length - a.length)[0];
  return key ? PAGE_PERMISSION[key] : undefined;
}

/** Tenant module (config MODULE_IDS) that gates a permission resource. Resources not listed are not module-gated. */
export const MODULE_OF_RESOURCE: Record<string, string> = {
  inbox: "inbox", messages: "inbox", ai: "ai", integrations: "integrations", webhooks: "integrations", api_keys: "integrations",
  segments: "audience", audience: "audience", analytics: "analytics", tasks: "tasks", accounts: "accounts", contacts: "accounts",
  campaigns: "campaigns", data_health: "data-health",
};
export const moduleOfPermission = (perm: string): string | undefined => MODULE_OF_RESOURCE[perm.slice(0, perm.lastIndexOf("."))];
