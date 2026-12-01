// ONE platform endpoint for the shared Meta app (AUD-065): POST/GET /api/webhooks/meta. Framework free so it is unit tested with fakes.
// A Meta app has a single callback URL, so tenants cannot each have their own. Trust model:
//   1. X-Hub-Signature-256 is verified on the RAW body with the PLATFORM app secret (META_APP_SECRET, plus META_APP_SECRET_PREVIOUS during
//      a rotation). No per-connection copy of the app secret is read or written.
//   2. The tenant is never taken from the payload: every `entry[].id` (Facebook Page id / Instagram account id) is looked up in
//      meta_assets, and the owning workspace, tenant and integration come from that row. Unknown or released assets are dropped.
//   3. Each entry is stored as its own webhook_inbox row (tenant-scoped, deduped on the entry's hash) and handed to the existing
//      connector_inbound queue, so the meta-ads connector parses and handles it exactly like a per-connection delivery.
// Bodies, signatures and secrets are never logged.
import { createHash } from "node:crypto";
import { LIMITS, type RateLimitResult } from "@/lib/security/rate-limit";
import { MAX_BODY_BYTES, type InboxStore, type Logger } from "./receive";
import { verifyPlatformSignature } from "./meta";
import { safeEqual } from "./util";

const NO_STORE = { "cache-control": "no-store" };
export const META_PLATFORM_CONNECTOR = "meta-ads";
export type MetaAssetPlatform = "facebook_page" | "instagram";

export interface MetaAssetRoute { tenantId: string; workspaceId: string; integrationId: string; connectorId: string; status: string }
export interface MetaPlatformStore extends Pick<InboxStore, "insertInbox" | "deleteInbox"> {
  /** meta_assets (platform, external_id) joined to its live integration; null when unknown, released or the integration is disabled. */
  routeAsset(platform: MetaAssetPlatform, externalId: string): Promise<MetaAssetRoute | null>;
}
export interface MetaPlatformDeps {
  store: MetaPlatformStore;
  /** False in demo, or when Supabase / service credentials are missing: every request is a 404. */
  enabled: boolean;
  /** META_APP_SECRET first, then META_APP_SECRET_PREVIOUS while rotating. Empty = not configured (503). */
  appSecrets: string[];
  /** META_WEBHOOK_VERIFY_TOKEN. */
  verifyToken?: string;
  rate(scope: string, id: string, cfg: { limit: number; windowMs: number }): Promise<RateLimitResult>;
  enqueue(connectorId: string, inboxId: number, tenantId: string): Promise<void>;
  log: Logger;
}
export interface MetaPlatformReq { method: "GET" | "POST"; headers: Headers; query: URLSearchParams; contentLength: number | null; ip: string; readBody(): Promise<string> }
export interface MetaPlatformRes { status: number; json?: unknown; text?: string; headers?: Record<string, string> }

const notFound = (): MetaPlatformRes => ({ status: 404, json: { ok: false }, headers: NO_STORE });
const notConfigured = (): MetaPlatformRes => ({ status: 503, json: { ok: false }, headers: NO_STORE });

async function throttled(d: MetaPlatformDeps, req: MetaPlatformReq): Promise<MetaPlatformRes | null> {
  const r = await d.rate("hook-ip", `meta:${req.ip.slice(0, 64)}`, { limit: LIMITS.webhookInbound.limit * 4, windowMs: LIMITS.webhookInbound.windowMs });
  return r.ok ? null : { status: 429, json: { ok: false }, headers: { ...NO_STORE, "Retry-After": String(r.retryAfterSec) } };
}

/** GET: Meta's subscription handshake (hub.mode=subscribe&hub.verify_token&hub.challenge). One platform token, constant-time compare. */
export async function metaPlatformGet(d: MetaPlatformDeps, req: MetaPlatformReq): Promise<MetaPlatformRes> {
  if (!d.enabled) return notFound();
  const limited = await throttled(d, req);
  if (limited) return limited;
  if (!d.verifyToken) { d.log.error("meta_platform_webhook_not_configured", { missing: "META_WEBHOOK_VERIFY_TOKEN" }); return notConfigured(); }
  const mode = req.query.get("hub.mode"), token = req.query.get("hub.verify_token"), challenge = req.query.get("hub.challenge");
  if (mode !== "subscribe" || !token || !challenge || challenge.length > 200) return { status: 403, headers: NO_STORE };
  if (!safeEqual(token, d.verifyToken)) { d.log.warn("meta_platform_challenge_failed"); return { status: 403, headers: NO_STORE }; }
  return { status: 200, text: challenge, headers: { ...NO_STORE, "content-type": "text/plain; charset=utf-8" } };
}

type R = Record<string, unknown>;
const isObj = (v: unknown): v is R => !!v && typeof v === "object" && !Array.isArray(v);
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
export { verifyPlatformSignature };
const ID = /^\d{1,32}$/;

/** Splits a verified delivery into one single-entry body per entry, tagged with the asset platform. Anything not Page/Instagram is dropped. */
export function splitEntries(raw: string): { platform: MetaAssetPlatform; externalId: string; body: string }[] | null {
  let j: unknown;
  try { j = JSON.parse(raw); } catch { return null; }
  if (!isObj(j) || !Array.isArray(j.entry)) return null;
  const platform: MetaAssetPlatform | null = j.object === "page" ? "facebook_page" : j.object === "instagram" ? "instagram" : null;
  const out: { platform: MetaAssetPlatform; externalId: string; body: string }[] = [];
  for (const e of j.entry) {
    if (!platform || !isObj(e)) continue;
    const id = typeof e.id === "number" ? String(Math.trunc(e.id)) : typeof e.id === "string" ? e.id.trim() : "";
    if (!ID.test(id)) continue;
    out.push({ platform, externalId: id, body: JSON.stringify({ object: j.object, entry: [e] }) });
  }
  return out;
}

export async function metaPlatformPost(d: MetaPlatformDeps, req: MetaPlatformReq): Promise<MetaPlatformRes> {
  if (!d.enabled) return notFound();
  const limited = await throttled(d, req);
  if (limited) return limited;
  if (!d.appSecrets.some(Boolean)) { d.log.error("meta_platform_webhook_not_configured", { missing: "META_APP_SECRET" }); return notConfigured(); }
  if (req.contentLength !== null && req.contentLength > MAX_BODY_BYTES) return { status: 413, json: { ok: false }, headers: NO_STORE };
  const raw = await req.readBody();
  if (Buffer.byteLength(raw, "utf8") > MAX_BODY_BYTES) return { status: 413, json: { ok: false }, headers: NO_STORE };
  if (!verifyPlatformSignature(raw, req.headers, d.appSecrets)) {
    d.log.warn("meta_platform_signature_failed");   // never the body, headers or secret; unsigned requests are not stored
    return { status: 401, json: { ok: false }, headers: NO_STORE };
  }
  const entries = splitEntries(raw);
  if (!entries) return { status: 200, json: { ok: true, routed: 0, duplicate: 0, ignored: 0 }, headers: NO_STORE };   // signed but not a Page/Instagram delivery: nothing to do, no retry wanted
  let routed = 0, ignored = 0, duplicate = 0;
  const created: number[] = [];
  for (const e of entries) {
    const route = await d.store.routeAsset(e.platform, e.externalId);
    if (!route || route.connectorId !== META_PLATFORM_CONNECTOR || ["disconnected", "not_configured", "showcase"].includes(route.status)) { ignored++; continue; }
    const ins = await d.store.insertInbox({
      connectorId: route.connectorId, connectionId: route.integrationId, tenantId: route.tenantId, workspaceId: route.workspaceId,
      providerEventId: `${route.integrationId}:meta:${sha(e.body)}`, signatureOk: true, headers: { "content-type": "application/json" }, body: e.body,
    });
    if (ins.duplicate || ins.id === null) { duplicate++; continue; }   // Meta retry of an entry already stored
    try { await d.enqueue(route.connectorId, ins.id, route.tenantId); created.push(ins.id); routed++; }
    catch {
      d.log.error("meta_platform_enqueue_failed", { integration: route.integrationId });
      for (const id of [...created, ins.id]) await d.store.deleteInbox(id).catch(() => undefined);   // so Meta's retry stores them again
      return { status: 503, json: { ok: false }, headers: NO_STORE };
    }
  }
  if (ignored) d.log.warn("meta_platform_entries_unrouted", { count: ignored });   // counts only: asset ids are not logged
  return { status: 200, json: { ok: true, routed, duplicate, ignored }, headers: NO_STORE };
}
