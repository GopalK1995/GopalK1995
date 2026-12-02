// ONE platform endpoint for Gmail push notifications: POST /api/webhooks/gmail, the target of the platform's Pub/Sub push subscription.
// Framework free so it is unit tested with fakes. Trust model:
//   1. The Google OIDC bearer token is verified exactly like the per-connection receiver (google-pubsub.ts), always fail closed: signature,
//      issuer, expiry, audience (this endpoint's URL) and the pinned push service account (GMAIL_PUBSUB_SERVICE_ACCOUNT).
//   2. The tenant is never taken from the request: the mailbox address in the notification is matched against the addresses recorded on
//      Gmail connections at connect time. An unknown address is acknowledged and dropped.
//   3. One webhook_inbox row per matching connection, deduped on the Pub/Sub messageId, holding only the history id, then the existing
//      connector_inbound queue; the gmail connector turns it into a threads sync.
// Tokens, bodies and addresses are never logged.
import { LIMITS, type RateLimitResult } from "@/lib/security/rate-limit";
import { GMAIL_CONNECTOR_ID } from "../google/gmail/constants";
import { decodeGmailPush, storedPushBody } from "../google/gmail/push";
import { verify as verifyPubsubToken } from "./google-pubsub";
import { MAX_BODY_BYTES, type InboxStore, type Logger } from "./receive";
import type { VerifyOpts } from "./util";

export const GMAIL_PUSH_PATH = "/api/webhooks/gmail";
/** The audience the push subscription must be set to: GMAIL_PUBSUB_AUDIENCE when given, else this endpoint's URL on APP_BASE_URL. "" = unknown. */
export function gmailPushAudience(env: Record<string, string | undefined>): string {
  const own = env.GMAIL_PUBSUB_AUDIENCE?.trim();
  if (own) return own;
  const base = env.APP_BASE_URL?.trim().replace(/\/+$/, "");
  return base ? `${base}${GMAIL_PUSH_PATH}` : "";
}

export interface GmailRoute { tenantId: string; workspaceId: string; integrationId: string }
export interface GmailPlatformStore extends Pick<InboxStore, "insertInbox" | "deleteInbox"> {
  /** Live Gmail connections that recorded this (lower-case) mailbox. Throws when the lookup itself fails. */
  routeMailbox(email: string): Promise<GmailRoute[]>;
}
export interface GmailPlatformDeps {
  store: GmailPlatformStore;
  /** False in demo, or when Supabase / service credentials are missing: every request is a 404. */
  enabled: boolean;
  audience: string;
  /** GMAIL_PUBSUB_SERVICE_ACCOUNT: the only sender accepted. */
  serviceAccount: string;
  rate(scope: string, id: string, cfg: { limit: number; windowMs: number }): Promise<RateLimitResult>;
  enqueue(connectorId: string, inboxId: number, tenantId: string): Promise<void>;
  log: Logger;
  now?: () => number;
  fetchKeys?: VerifyOpts["fetchKeys"];
}
export interface GmailPlatformReq { headers: Headers; contentLength: number | null; ip: string; readBody(): Promise<string> }
export interface GmailPlatformRes { status: number; headers: Record<string, string> }

const res = (status: number, extra: Record<string, string> = {}): GmailPlatformRes => ({ status, headers: { "cache-control": "no-store", ...extra } });

export async function gmailPlatformPost(d: GmailPlatformDeps, req: GmailPlatformReq): Promise<GmailPlatformRes> {
  if (!d.enabled) return res(404);
  if (!req.headers.get("authorization")?.startsWith("Bearer ")) return res(401);   // nothing is read or counted without a token
  const limited = await d.rate("hook-ip", `gmail:${req.ip.slice(0, 64)}`, { limit: LIMITS.webhookInbound.limit * 4, windowMs: LIMITS.webhookInbound.windowMs });
  if (!limited.ok) return res(429, { "Retry-After": String(limited.retryAfterSec) });
  if (!d.audience || !d.serviceAccount.trim()) { d.log.error("gmail_push_not_configured", { missing: !d.audience ? "APP_BASE_URL" : "GMAIL_PUBSUB_SERVICE_ACCOUNT" }); return res(503); }
  const valid = await verifyPubsubToken("", req.headers, d.audience, { production: true, pubsubServiceAccount: d.serviceAccount, now: d.now?.(), fetchKeys: d.fetchKeys });
  if (!valid) { d.log.warn("gmail_push_token_rejected"); return res(401); }
  if (req.contentLength !== null && req.contentLength > MAX_BODY_BYTES) return res(413);
  const raw = await req.readBody();
  if (Buffer.byteLength(raw, "utf8") > MAX_BODY_BYTES) return res(413);
  const push = decodeGmailPush(raw);
  if (!push) { d.log.warn("gmail_push_malformed"); return res(204); }   // authentic but unusable: a retry would never succeed

  let routes: GmailRoute[];
  try { routes = await d.store.routeMailbox(push.emailAddress); }
  catch { d.log.error("gmail_push_lookup_failed"); return res(503); }
  if (!routes.length) { d.log.warn("gmail_push_unrouted"); return res(204); }

  for (const r of routes) {
    let id: number | null = null;
    try {
      const ins = await d.store.insertInbox({
        connectorId: GMAIL_CONNECTOR_ID, connectionId: r.integrationId, tenantId: r.tenantId, workspaceId: r.workspaceId,
        providerEventId: `${r.integrationId}:${push.messageId}`, signatureOk: true, headers: { "content-type": "application/json" }, body: storedPushBody(push),
      });
      if (ins.duplicate || ins.id === null) continue;   // Pub/Sub redelivery: already stored and queued
      id = ins.id;
      await d.enqueue(GMAIL_CONNECTOR_ID, id, r.tenantId);
    } catch {
      d.log.error("gmail_push_enqueue_failed", { integration: r.integrationId });
      if (id !== null) await d.store.deleteInbox(id).catch(() => undefined);   // so the redelivery is not treated as a duplicate
      return res(503);
    }
  }
  return res(204);
}
