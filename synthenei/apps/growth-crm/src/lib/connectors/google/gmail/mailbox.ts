// Which mailboxes a Gmail connection reads, recorded on the integrations row at connect time so the platform push endpoint can find the
// connection from the address in a notification. The addresses come from Google's own profile call made with the user's fresh grant, never
// from user input. No migration: external_account_id holds the primary mailbox, settings.gmail_mailboxes all of them.
import { from } from "@/lib/db/query";
import type { Db } from "@/lib/db/client";
import { loadSecrets } from "../../core/secrets";
import type { VaultPort } from "../../core/ports";
import type { ConnectionRow, ConnectionSecrets } from "../../core/types";
import { grantsOf } from "../calendar/grants";
import { CRED } from "../shared/constants";
import { gmailGatewayFor } from "./config";
import { normaliseMailbox } from "./push";

export const MAILBOXES_SETTING = "gmail_mailboxes";

/** The address behind a freshly exchanged token. A failed lookup returns undefined: connecting still works, only push routing is missing. */
export async function gmailMailboxOf(secrets: ConnectionSecrets, env: Record<string, string | undefined>, fetchImpl?: typeof fetch): Promise<string | undefined> {
  try { return normaliseMailbox((await gmailGatewayFor({ secrets, env, fetchImpl }).profile(secrets[CRED.accessToken] ?? "")).email) ?? undefined; }
  catch { return undefined; }
}

export function mailboxesOf(secrets: ConnectionSecrets): { primary: string | null; all: string[] } {
  const grants = grantsOf(secrets);
  const all = [...new Set(grants.map((g) => normaliseMailbox(g.email)).filter((e): e is string => !!e))].sort();
  return { primary: normaliseMailbox(grants.find((g) => g.primary)?.email), all };
}

export function rowHasMailbox(row: { external_account_id?: unknown; settings?: unknown }, email: string): boolean {
  if (normaliseMailbox(row.external_account_id) === email) return true;
  const list = (row.settings as Record<string, unknown> | null | undefined)?.[MAILBOXES_SETTING];
  return Array.isArray(list) && list.some((x) => normaliseMailbox(x) === email);
}

/** Rewrites the recorded mailboxes from the connection's Vault bundle (service-role client). */
export async function recordGmailMailboxes(db: Db, vault: VaultPort, conn: ConnectionRow): Promise<void> {
  const { primary, all } = mailboxesOf(await loadSecrets(vault, conn));
  const read = await from(db, "integrations").select("settings").eq("id", conn.id).eq("tenant_id", conn.tenantId).limit(1);
  const row = (read.data as { settings?: Record<string, unknown> | null }[] | null)?.[0];
  if (read.error || !row) throw new Error("gmail mailbox: read failed");
  const w = await from(db, "integrations").update({ settings: { ...(row.settings ?? {}), [MAILBOXES_SETTING]: all }, external_account_id: primary, external_account_label: primary }).eq("id", conn.id).eq("tenant_id", conn.tenantId).select("id");
  if (w.error) throw new Error("gmail mailbox: write failed");
}
