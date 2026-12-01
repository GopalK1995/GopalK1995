// Public lead intake (AUD-151): POST /api/public/leads. Order of checks, cheapest first:
//   1. honeypot (pretend success)  2. per-IP throttle (shared DB counter via the AUD-113 limiter, never per workspace, so a flood from
//   one address cannot lock the workspace for everyone else)  3. field validation  4. Turnstile (skipped with one warning while
//   TURNSTILE_SECRET_KEY is unset)  5. public.submit_lead through the service role.
// Before migration 0046 the anon role may still call submit_lead; after it only service_role may. This route works in both states:
// it uses the service key when configured (always allowed) and the anon key otherwise (allowed only before 0046).
import { createHash } from "node:crypto";
import { rateLimit, type RateLimitResult } from "../security/rate-limit";
import { verifyTurnstile, type TurnstileResult } from "../security/turnstile";
import { ipHash, uaClass } from "../privacy/evidence";

export const ROLES = ["Managing partner / owner", "Senior advocate / practice head", "Associate / lawyer", "Legal operations / admin", "Other"] as const;
export const INTAKE_FORM_ID = "public-intake/api@v1";
/** Per address: 10 submissions per 10 minutes. Per address and email: 3 per hour. Both are keyed by IP, so no one can lock others out. */
export const INTAKE_LIMITS = { ip: { limit: 10, windowMs: 10 * 60_000 }, ipEmail: { limit: 3, windowMs: 60 * 60_000 } } as const;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^@\s]{2,}$/;
const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"] as const;
const s = (v: unknown, n = 200) => (typeof v === "string" ? v.trim().slice(0, n) : "");

export interface SubmitOutcome { ok: true; id: string | null }
export interface SubmitFailure { ok: false; status: number }
export interface IntakeDeps {
  verify: (token: unknown, ip: string) => Promise<TurnstileResult>;
  limit: (scope: string, id: string, cfg: { limit: number; windowMs: number }) => Promise<RateLimitResult>;
  /** Calls public.submit_lead with the given named arguments. */
  submit: (args: Record<string, unknown>) => Promise<SubmitOutcome | SubmitFailure>;
  evidenceSecret: string;
  log: (msg: string, fields?: Record<string, unknown>) => void;
}
export interface IntakeReq { body: unknown; ip: string; userAgent: string | null; referer: string | null; defaultWorkspace?: string }
export interface IntakeRes { status: number; json: Record<string, unknown>; headers?: Record<string, string> }

function cleanUtm(v: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!v || typeof v !== "object") return out;
  for (const k of UTM_KEYS) { const val = s((v as Record<string, unknown>)[k], 120); if (val) out[k] = val; }
  return out;
}

export async function handleIntake(req: IntakeReq, deps: IntakeDeps): Promise<IntakeRes> {
  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) return { status: 400, json: { error: "Invalid request" } };
  const b = req.body as Record<string, unknown>;
  if (s(b.website)) return { status: 200, json: { ok: true } }; // honeypot: pretend success, store nothing

  const ip = req.ip || "unknown";
  const tooMany = (r: RateLimitResult): IntakeRes => ({ status: 429, json: { error: "Too many requests. Please try again later." }, headers: { "Retry-After": String(Math.max(1, r.retryAfterSec)) } });
  const ipHit = await deps.limit("leadip", ip, INTAKE_LIMITS.ip);
  if (!ipHit.ok) return tooMany(ipHit);

  const lead = {
    name: s(b.name, 120), email: s(b.email, 160).toLowerCase(), firm: s(b.firm, 160), role: s(b.role, 80), phone: s(b.phone, 30),
    followup: b.consent_followup === true || b.consent === true, marketing: b.consent_marketing === true, utm: cleanUtm(b.utm),
  };
  const errors: Record<string, string> = {};
  if (lead.name.length < 2) errors.name = "Please enter your name.";
  if (!EMAIL.test(lead.email)) errors.email = "Please enter a valid work email.";
  if (lead.firm.length < 2) errors.firm = "Please enter your organisation.";
  if (!(ROLES as readonly string[]).includes(lead.role)) errors.role = "Please select your role.";
  if (lead.phone && !/^[+\d][\d\s-]{7,18}$/.test(lead.phone)) errors.phone = "Please enter a valid phone number.";
  if (!lead.followup) errors.consent = "Please tick the box that lets us contact you, or leave the form.";
  const workspace = s(b.workspace, 80) || req.defaultWorkspace || "";
  if (!workspace) return { status: 422, json: { errors: { workspace: "Unknown form." } } };
  if (Object.keys(errors).length) return { status: 422, json: { errors } };

  // The email bucket is keyed by IP too: it slows one address hammering one mailbox without letting a stranger block the real owner (the address is stored hashed, never in clear).
  const emailHit = await deps.limit("leadipemail", `${ip}|${createHash("sha256").update(lead.email).digest("hex").slice(0, 32)}`, INTAKE_LIMITS.ipEmail);
  if (!emailHit.ok) return tooMany(emailHit);

  const cap = await deps.verify(b.turnstileToken ?? b["cf-turnstile-response"], ip);
  if (!cap.ok) {
    deps.log("lead_intake_captcha_refused", { reason: cap.reason });
    return cap.reason === "unavailable"
      ? { status: 503, json: { error: "Verification is unavailable. Please try again in a moment." } }
      : { status: 422, json: { errors: { captcha: "Please complete the verification and try again." } } };
  }

  let path = "/";
  try { path = new URL(req.referer || "/", "http://x").pathname.slice(0, 300); } catch { /* keep "/" */ }
  const args = {
    p_workspace: workspace, p_full_name: lead.name, p_email: lead.email, p_phone: lead.phone || null, p_firm_name: lead.firm, p_role_title: lead.role,
    p_consent_followup: lead.followup, p_consent_marketing: lead.marketing, p_notice_version: s(b.notice_version, 20) || "v1", p_utm: lead.utm, p_landing_path: path,
    p_anon_id: /^[A-Za-z0-9_-]{8,64}$/.test(s(b.anon_id, 80)) ? s(b.anon_id, 80) : null, // consent is checked in the database (0048): without a grant the id is dropped
    p_form_id: INTAKE_FORM_ID, p_ip_hash: ipHash(ip === "unknown" ? null : ip, deps.evidenceSecret), p_ua_class: uaClass(req.userAgent),
  };
  const out = await deps.submit(args);
  if (!out.ok) {
    deps.log("lead_intake_submit_failed", { status: out.status });
    if (out.status === 422) return { status: 422, json: { error: "We could not accept that request. Please check the form." } };
    return { status: out.status === 429 ? 429 : 502, json: { error: "Could not save your request. Please try again." } };
  }
  return { status: 200, json: { ok: true } };
}

// ---- runtime wiring (server only) ----

type RpcClient = { rpc(fn: string, args: Record<string, unknown>): PromiseLike<{ data: unknown; error: { code?: string; message?: string } | null }> };

/** One submit_lead call; on PGRST202 (migration 0032 not applied: the evidence parameters do not exist yet) the same call goes without them. */
export async function callSubmitLead(db: RpcClient, args: Record<string, unknown>): Promise<SubmitOutcome | SubmitFailure> {
  let r = await db.rpc("submit_lead", args);
  if (r.error?.code === "PGRST202") {
    const rest = { ...args };
    delete rest.p_form_id; delete rest.p_ip_hash; delete rest.p_ua_class;
    r = await db.rpc("submit_lead", rest);
  }
  if (!r.error) return { ok: true, id: typeof r.data === "string" ? r.data : null };
  const code = r.error.code ?? "";
  return { ok: false, status: code === "54000" ? 429 : code === "22023" ? 422 : 502 };
}

export async function runtimeDeps(): Promise<IntakeDeps> {
  const { log } = await import("../obs/log");
  const logger = (msg: string, fields: Record<string, unknown> = {}) => { void log("warn", msg, fields).catch(() => undefined); };
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  let db: RpcClient | null = null;
  if (url && service) {
    const { serviceForSystem } = await import("../db/service-access");
    db = serviceForSystem("lead-intake") as unknown as RpcClient;
  } else if (url && anon) {
    const { createClient } = await import("@supabase/supabase-js");
    db = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } }) as unknown as RpcClient;
  }
  return {
    verify: (token, ip) => verifyTurnstile(token, ip),
    limit: (scope, id, cfg) => rateLimit(scope, id, cfg),
    submit: async (args) => (db ? callSubmitLead(db, args) : { ok: false, status: 503 }),
    evidenceSecret: process.env.LEAD_EVIDENCE_SECRET || "",
    log: logger,
  };
}
