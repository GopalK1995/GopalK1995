import { NextResponse } from "next/server";
import { FORM_ID, clientIp, ipHash, uaClass } from "@/lib/evidence";
import { verifyCaptcha } from "@/lib/turnstile";

// Per-address throttle (AUD-151). Shared counter public.rate_limit_hit (service role only) when the service key is set, else a local bucket.
// Keyed by IP, never by workspace: one flood cannot lock the form for everyone.
const local = new Map<string, { n: number; reset: number }>();
async function ipAllowed(ip: string): Promise<boolean> {
  const LIMIT = 10, WINDOW_S = 600, now = Date.now();
  const b = local.get(ip) ?? { n: 0, reset: now + WINDOW_S * 1000 };
  if (b.reset <= now) { b.n = 0; b.reset = now + WINDOW_S * 1000; }
  b.n += 1; local.set(ip, b);
  if (local.size > 5000) for (const [k, v] of local) if (v.reset <= now) local.delete(k);
  if (b.n > LIMIT) return false;
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || "").replace(/\/$/, "");
  const sk = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !sk) return true;
  try {
    const r = await fetch(`${url}/rest/v1/rpc/rate_limit_hit`, { method: "POST", headers: { apikey: sk, Authorization: `Bearer ${sk}`, "Content-Type": "application/json" }, body: JSON.stringify({ p_bucket: `leadip:${ip}`, p_limit: LIMIT, p_window_s: WINDOW_S }), cache: "no-store" });
    if (r.ok) return (await r.json().catch(() => true)) !== false;
  } catch { /* the local bucket above already applied */ }
  return true;
}

const ROLES = ["Managing partner / owner", "Senior advocate / practice head", "Associate / lawyer", "Legal operations / admin", "Other"];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const free = /@(gmail|yahoo|hotmail|outlook|rediffmail)\./i;
const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"] as const;

type Body = Record<string, unknown>;
const s = (v: unknown, n = 200) => (typeof v === "string" ? v.trim().slice(0, n) : "");

/** Keep only the five UTM keys, string values, 120 chars each (the DB applies the same whitelist). */
function cleanUtm(v: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!v || typeof v !== "object") return out;
  for (const k of UTM_KEYS) {
    const val = s((v as Record<string, unknown>)[k], 120);
    if (val) out[k] = val;
  }
  return out;
}

/**
 * Supabase intake: calls the SECURITY DEFINER RPC public.submit_lead with the anon (publishable) key.
 * The RPC validates again, throttles, writes leads + consent_log + lead_events, and returns only the lead id.
 * No table is readable with this key. The service-role key is an optional server-only fallback.
 */
type Evidence = { formId: string; ipHash: string | null; uaClass: string };
type SbLead = { name: string; email: string; organisation: string; role: string; phone: string; utm: Record<string, string>; followup: boolean; marketing: boolean };
async function submitToSupabase(lead: SbLead, path: string, ev: Evidence) {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || "").replace(/\/$/, "");
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  const headers: Record<string, string> = { apikey: key, "Content-Type": "application/json" };
  if (key.startsWith("eyJ")) headers.Authorization = `Bearer ${key}`; // legacy JWT keys; sb_publishable_ keys use apikey only
  const base = {
    p_workspace: process.env.NEXT_PUBLIC_LEAD_WORKSPACE || process.env.LEAD_WORKSPACE || "lawsome-tn",
    p_full_name: lead.name,
    p_email: lead.email,
    p_phone: lead.phone || null,
    p_firm_name: lead.organisation,
    p_role_title: lead.role,
    // Two separate boxes, neither pre-ticked: contact about the demo (needed to answer the request) and marketing (optional, off by default).
    p_consent_followup: lead.followup,
    p_consent_marketing: lead.marketing,
    p_notice_version: process.env.PRIVACY_NOTICE_VERSION || "v1",
    p_utm: lead.utm,
    p_landing_path: path,
  };
  // After migration 0046 only service_role may call submit_lead: when the anon key is refused (401/403 or 42501) the same call goes with the server-only service key.
  const sk = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const call = async (body: Record<string, unknown>) => {
    const go = (h: Record<string, string>) => fetch(`${url}/rest/v1/rpc/submit_lead`, { method: "POST", headers: h, body: JSON.stringify(body), cache: "no-store" }).catch(() => null);
    const r = await go(headers);
    if (r && sk && (r.status === 401 || r.status === 403)) return go({ apikey: sk, Authorization: `Bearer ${sk}`, "Content-Type": "application/json" });
    return r;
  };
  // Evidence parameters exist once migration 0032 is applied. Until then PostgREST answers PGRST202 and the same call goes without them.
  let r = await call({ ...base, p_form_id: ev.formId, p_ip_hash: ev.ipHash, p_ua_class: ev.uaClass });
  if (r && r.status === 404) {
    const peek = (await r.clone().json().catch(() => ({}))) as { code?: string };
    if (peek.code === "PGRST202") r = await call(base);
  }
  if (!r) return { ok: false, status: 503 };
  if (r.ok) return { ok: true, status: 200, id: ((await r.json().catch(() => null)) as string | null) ?? undefined };
  const err = (await r.json().catch(() => ({}))) as { code?: string };
  console.error("[leads] submit_lead failed", r.status, err.code ?? "");
  return { ok: false, status: err.code === "54000" ? 429 : err.code === "22023" ? 422 : 502 };
}

export async function POST(req: Request) {
  let b: Body;
  try { b = await req.json(); } catch { return NextResponse.json({ error: "Invalid request" }, { status: 400 }); }
  if (s(b.website)) return NextResponse.json({ ok: true }); // honeypot: pretend success
  const ip = clientIp(req.headers);
  if (!(await ipAllowed(ip || "unknown"))) return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429, headers: { "Retry-After": "600" } });

  const lead = {
    name: s(b.name, 120), email: s(b.email, 160).toLowerCase(), organisation: s(b.firm, 160),
    role: s(b.role, 80), phone: s(b.phone, 30),
    // consent_followup is the current field; the old single `consent` flag still means "contact me about the demo" and nothing more.
    followup: b.consent_followup === true || b.consent === true, marketing: b.consent_marketing === true,
    utm: cleanUtm(b.utm), source: "lawsome-landing",
  };
  const errors: Record<string, string> = {};
  if (lead.name.length < 2) errors.name = "Please enter your name.";
  if (!EMAIL.test(lead.email)) errors.email = "Please enter a valid work email.";
  if (lead.organisation.length < 2) errors.firm = "Please enter your law firm.";
  if (!ROLES.includes(lead.role)) errors.role = "Please select your role.";
  if (lead.phone && !/^[+\d][\d\s-]{7,18}$/.test(lead.phone)) errors.phone = "Please enter a valid phone number.";
  if (!lead.followup) errors.consent = "Please tick the box that lets us contact you about the demo, or leave the form.";
  if (Object.keys(errors).length) return NextResponse.json({ errors }, { status: 422 });

  const cap = await verifyCaptcha(b.turnstileToken ?? b["cf-turnstile-response"], ip);
  if (!cap.ok) return cap.reason === "unavailable" ? NextResponse.json({ error: "Verification is unavailable. Please try again." }, { status: 503 }) : NextResponse.json({ errors: { captcha: "Please complete the verification and try again." } }, { status: 422 });

  const record = { ...lead, personal_email: free.test(lead.email), created_at: new Date().toISOString() };
  let path = "/";
  try { path = new URL(req.headers.get("referer") || "/", "http://x").pathname.slice(0, 300); } catch { /* keep "/" */ }

  let stored = false;
  const evidence: Evidence = { formId: FORM_ID, ipHash: ipHash(clientIp(req.headers), process.env.LEAD_EVIDENCE_SECRET || ""), uaClass: uaClass(req.headers.get("user-agent")) };
  const sb = await submitToSupabase(lead, path, evidence);
  if (sb) {
    stored = sb.ok;
    if (sb.status === 429) return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 });
  }

  const hook = process.env.LEAD_WEBHOOK_URL;
  if (hook) {
    // Routes a notification to the team (Slack / Zapier). Name, role and firm only: no email or phone in chat tools.
    const crm = process.env.CRM_BASE_URL && sb && "id" in sb && sb.id ? ` · ${process.env.CRM_BASE_URL.replace(/\/$/, "")}/leads/${sb.id}` : "";
    const ok = await fetch(hook, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: `New LAWSOME demo request: ${record.name} (${record.role}) · ${record.organisation}${crm}` }),
    }).then((r) => r.ok).catch(() => false);
    stored = ok || stored;
  }
  if (!sb && !hook) console.log("[leads:demo-mode]", JSON.stringify({ ...record, email: record.email.replace(/^[^@]+/, "***"), phone: record.phone ? "***" : "" })); // no backend configured yet
  return NextResponse.json({ ok: true, stored });
}
