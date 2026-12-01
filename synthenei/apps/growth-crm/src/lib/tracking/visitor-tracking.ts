// Visitor tracking behind recorded consent (AUD-117, PRIV-010/011). Server handlers for the two public routes:
//   POST /api/public/consent  the cookie banner records the analytics_cookies grant (or its withdrawal) through public.record_visitor_consent
//   POST /api/public/track    one analytics event; public.track_event refuses it (42501) unless a live grant exists for that anon_id
// The database is the gate (migration 0048, not applied by the author); the routes add validation, a per-address limit and consent evidence.
// Until 0048 is applied the grant RPC does not exist: /consent answers 503 and nothing is tracked, which is the safe direction.
import { ipHash, uaClass } from "../privacy/evidence";
import type { RateLimitResult } from "../security/rate-limit";

export const EVENT_NAMES = ["page_view", "cta_click", "form_start", "tour_play", "pricing_view", "demo_booked"] as const;
export const ANON_ID_RE = /^[A-Za-z0-9_-]{8,64}$/;
export const TRACK_LIMIT = { limit: 120, windowMs: 60_000 } as const;
export const CONSENT_LIMIT = { limit: 20, windowMs: 10 * 60_000 } as const;
const s = (v: unknown, n = 200) => (typeof v === "string" ? v.trim().slice(0, n) : "");

type RpcResult = { error: { code?: string; message?: string } | null };
export interface TrackingDeps {
  /** Service-role call (record_visitor_consent is service_role only). */
  rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<RpcResult>;
  /** Anon-key call: track_event is the public door and the database itself checks the grant, so no privileged client is used per event. */
  publicRpc: (fn: string, args: Record<string, unknown>) => PromiseLike<RpcResult>;
  limit: (scope: string, id: string, cfg: { limit: number; windowMs: number }) => Promise<RateLimitResult>;
  evidenceSecret: string;
  log: (msg: string, fields?: Record<string, unknown>) => void;
}
export interface TrackingReq { body: unknown; ip: string; userAgent: string | null; defaultWorkspace?: string }
export interface TrackingRes { status: number; json: Record<string, unknown>; headers?: Record<string, string> }

const bad: TrackingRes = { status: 400, json: { error: "Invalid request" } };
const tooMany = (r: RateLimitResult): TrackingRes => ({ status: 429, json: { error: "Too many requests." }, headers: { "Retry-After": String(Math.max(1, r.retryAfterSec)) } });

function obj(body: unknown): Record<string, unknown> | null {
  return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
}
function cleanUtm(v: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  const o = obj(v);
  if (!o) return out;
  for (const k of ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"]) { const val = s(o[k], 120); if (val) out[k.slice(4)] = val; }
  return out;
}

/** Banner decision. `granted: false` is a withdrawal. Anything but a literal boolean is refused: consent is never inferred. */
export async function handleConsent(req: TrackingReq, deps: TrackingDeps): Promise<TrackingRes> {
  const b = obj(req.body);
  if (!b || typeof b.granted !== "boolean") return bad;
  const anon = s(b.anon_id, 80);
  const workspace = s(b.workspace, 80) || req.defaultWorkspace || "";
  if (!ANON_ID_RE.test(anon) || !workspace) return bad;
  const hit = await deps.limit("visitorconsent", req.ip || "unknown", CONSENT_LIMIT);
  if (!hit.ok) return tooMany(hit);
  const { error } = await deps.rpc("record_visitor_consent", {
    p_workspace: workspace, p_anon_id: anon, p_granted: b.granted, p_notice_version: s(b.notice_version, 20) || "v1",
    p_ip_hash: ipHash(req.ip === "unknown" ? null : req.ip, deps.evidenceSecret), p_ua_class: uaClass(req.userAgent),
  });
  if (!error) return { status: 200, json: { ok: true, granted: b.granted } };
  deps.log("visitor_consent_failed", { code: error.code });
  if (error.code === "22023") return bad;
  return { status: 503, json: { error: "Could not record your choice. Nothing is being tracked." } };
}

/** One event. Refused with 403 when the visitor has no live analytics grant; never retried, never queued. */
export async function handleTrack(req: TrackingReq, deps: TrackingDeps): Promise<TrackingRes> {
  const b = obj(req.body);
  if (!b) return bad;
  const anon = s(b.anon_id, 80);
  const name = s(b.event, 40);
  const workspace = s(b.workspace, 80) || req.defaultWorkspace || "";
  if (!ANON_ID_RE.test(anon) || !workspace || !(EVENT_NAMES as readonly string[]).includes(name)) return bad;
  const hit = await deps.limit("visitortrack", req.ip || "unknown", TRACK_LIMIT);
  if (!hit.ok) return tooMany(hit);
  const { error } = await deps.publicRpc("track_event", {
    p_workspace: workspace, p_anon_id: anon, p_event_name: name, p_path: s(b.path, 300) || null, p_utm: cleanUtm(b.utm), p_props: {},
  });
  if (!error) return { status: 204, json: {} };
  if (error.code === "42501") return { status: 403, json: { error: "Analytics consent required." } };
  if (error.code === "22023") return bad;
  deps.log("visitor_track_failed", { code: error.code });
  return { status: 503, json: { error: "Not recorded." } };
}

export async function runtimeTrackingDeps(): Promise<TrackingDeps> {
  const { log } = await import("../obs/log");
  const { rateLimit } = await import("../security/rate-limit");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  type Rpc = TrackingDeps["rpc"];
  let svc: { rpc: Rpc } | null = null;
  let pub: { rpc: Rpc } | null = null;
  if (url && service) {
    const { serviceForSystem } = await import("../db/service-access");
    svc = serviceForSystem("visitor-consent") as unknown as { rpc: Rpc };
  }
  if (url && anon) {
    const { createClient } = await import("@supabase/supabase-js");
    pub = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } }) as unknown as { rpc: Rpc };
  }
  return {
    rpc: async (fn, args) => (svc ? svc.rpc(fn, args) : { error: { code: "no_db" } }),
    publicRpc: async (fn, args) => (pub ? pub.rpc(fn, args) : { error: { code: "no_db" } }),
    limit: (scope, id, cfg) => rateLimit(scope, id, cfg),
    evidenceSecret: process.env.LEAD_EVIDENCE_SECRET || "",
    log: (msg, fields = {}) => { void log("warn", msg, fields).catch(() => undefined); },
  };
}

/** CORS for the public routes: only origins in LEAD_INTAKE_ALLOWED_ORIGINS (the same list as the lead form) are echoed. */
export function trackingCors(origin: string | null, allowedEnv: string | undefined): Record<string, string> {
  const allowed = (allowedEnv ?? "").split(",").map((x) => x.trim().replace(/\/$/, "")).filter(Boolean);
  const base: Record<string, string> = { "cache-control": "no-store", vary: "Origin" };
  if (origin && allowed.includes(origin.replace(/\/$/, ""))) {
    return { ...base, "access-control-allow-origin": origin, "access-control-allow-methods": "POST, OPTIONS", "access-control-allow-headers": "content-type", "access-control-max-age": "600" };
  }
  return base;
}

/** Shared POST body for both routes: size cap, JSON parse, handler, CORS. */
export async function runTrackingRoute(
  req: { headers: Headers; text(): Promise<string> }, handler: typeof handleConsent, ip: string,
): Promise<{ status: number; body: Record<string, unknown> | null; headers: Record<string, string> }> {
  const h = trackingCors(req.headers.get("origin"), process.env.LEAD_INTAKE_ALLOWED_ORIGINS);
  const len = req.headers.get("content-length");
  if (len && Number(len) > 4096) return { status: 413, body: { error: "Invalid request" }, headers: h };
  let body: unknown;
  try { const text = await req.text(); if (text.length > 4096) throw new Error("big"); body = JSON.parse(text); } catch { return { status: 400, body: { error: "Invalid request" }, headers: h }; }
  try {
    const r = await handler({ body, ip, userAgent: req.headers.get("user-agent"), defaultWorkspace: process.env.LEAD_INTAKE_WORKSPACE }, await runtimeTrackingDeps());
    return { status: r.status, body: r.status === 204 ? null : r.json, headers: { ...h, ...(r.headers ?? {}) } };
  } catch {
    return { status: 500, body: { error: "Not recorded." }, headers: h };
  }
}
