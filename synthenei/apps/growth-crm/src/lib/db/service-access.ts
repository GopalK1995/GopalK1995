// Audited facade over the service-role client (AUD-130 / SEC-039). Code under src/app and src/components must not import
// "@/lib/db/service" (eslint no-restricted-imports); it asks for the client through one of these two functions instead, so every
// use names who is acting (a verified principal's ids, taken after the auth check) and why (a closed list of purposes), and
// leaves one log line. The service role bypasses RLS, so the caller is still responsible for checking that the actor may touch
// the workspace it passes: this facade makes each use visible and greppable, it does not replace that check.
// server-only is enforced transitively: ./service imports it.
import { log } from "@/lib/obs/log";
import type { Db } from "./client";
import { serviceDb } from "./service";

/** Ids of an already-authenticated caller (session / principal). At least one id is required. */
export interface ServiceActor { uid?: string | null; tenantId?: string | null; workspaceId?: string | null }

/** Why a signed-in user's request needs the service role (RLS blocks the user's own client from doing it). */
export type ServicePurpose =
  | "ai-byok-vault"           // store / remove a tenant's AI key in the Vault; clients cannot write secret_id
  | "meta-connect"            // Meta Page connect / disconnect / webhook retry (secrets live in the Vault)
  | "backup-checks"           // data-health evaluation, heartbeat and restore-drill rows
  | "import-dedupe-index"     // workspace-wide existing-key index so duplicates are never missed
  | "privacy-fulfilment"      // erasure / retention / notice work across rows the requester's RLS hides
  | "webhook-endpoints"       // outbound webhook endpoints and their signing secrets
  | "member-invite-email"     // auth.admin invite email
  | "admin-ops"               // platform-admin queue console
  | "oauth-callback"          // consume the one-time OAuth state
  | "oauth-start"             // store the one-time OAuth state
  | "record-collab-read-check"; // can this user read the record (mentions, comments)

/** Jobs, probes and other callers with no signed-in user (each authenticates itself, e.g. the cron secret). */
export type SystemPurpose = "cron-tick" | "health-probe" | "lead-intake" | "visitor-consent";

/** The service-role client for a verified actor and a named purpose. Throws without an actor id. */
export function serviceAs(actor: ServiceActor, purpose: ServicePurpose): Db {
  if (!actor.uid && !actor.tenantId && !actor.workspaceId) throw new Error(`serviceAs(${purpose}): a verified actor is required`);
  void log("info", "privileged_db.access", { purpose, ...(actor.uid ? { user_id: actor.uid } : {}), tenant_id: actor.tenantId ?? undefined, workspace_id: actor.workspaceId ?? undefined }).catch(() => undefined);
  return serviceDb();
}

/** The service-role client for a system caller. The purpose list is closed so a new use shows up in review. */
export function serviceForSystem(purpose: SystemPurpose): Db {
  void log("info", "privileged_db.access", { purpose, principal_kind: "system" }).catch(() => undefined);
  return serviceDb();
}
