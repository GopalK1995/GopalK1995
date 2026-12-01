"use client";
import { useEffect, useRef, useState } from "react";
import { captureUtm, track } from "@/lib/track";
import { submitLead } from "@/lib/submitLead";

const ROLES = ["Managing partner / owner", "Senior advocate / practice head", "Associate / lawyer", "Legal operations / admin", "Other"];
type Errors = Partial<Record<"name" | "email" | "firm" | "role" | "phone" | "consent" | "captcha", string>>;
// Cloudflare Turnstile site key (public). Unset = no widget; the server then skips verification too (secret unset).
const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "";
type TurnstileApi = { reset: () => void };
const PRIVACY_LINK = <a href="/privacy" style={{ textDecoration: "underline" }}>privacy notice</a>;
// Where a person withdraws: the workspace's public privacy page in the CRM (it verifies the email and applies the withdrawal at once).
const WITHDRAW_URL = process.env.NEXT_PUBLIC_PRIVACY_REQUEST_URL || "/privacy";

export function LeadForm() {
  const [errors, setErrors] = useState<Errors>({});
  const [state, setState] = useState<"idle" | "sending" | "done" | "fail">("idle");
  const started = useRef(false);
  useEffect(() => {
    if (!TURNSTILE_SITE_KEY || document.querySelector("script[data-turnstile]")) return;
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js"; s.async = true; s.defer = true; s.dataset.turnstile = "1";
    document.head.appendChild(s);
  }, []);
  const onStart = () => { if (!started.current) { started.current = true; track("form_start"); } };

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const str = (k: string) => String(f.get(k) ?? "");
    const body = { name: str("name"), email: str("email"), firm: str("firm"), role: str("role"), phone: str("phone"), website: str("website"), consent_followup: f.get("consent_followup") === "on", consent_marketing: f.get("consent_marketing") === "on", utm: captureUtm(), turnstileToken: str("cf-turnstile-response") };
    const local: Errors = {};
    if (String(body.name ?? "").trim().length < 2) local.name = "Please enter your name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(body.email ?? "").trim())) local.email = "Please enter a valid work email.";
    if (String(body.firm ?? "").trim().length < 2) local.firm = "Please enter your law firm.";
    if (!body.role) local.role = "Please select your role.";
    if (TURNSTILE_SITE_KEY && !body.turnstileToken) local.captcha = "Please complete the verification.";
    if (!body.consent_followup) local.consent = "Please tick the first box so we can contact you about the demo.";
    setErrors(local);
    if (Object.keys(local).length) return;
    setState("sending");
    try {
      const r = await submitLead(body);
      if (!r.ok && r.status === 422 && r.errors) { setErrors(r.errors); setState("idle"); (window as unknown as { turnstile?: TurnstileApi }).turnstile?.reset(); return; }
      if (!r.ok) throw new Error();
      track("form_submit", { role: body.role });
      setState("done");
    } catch { setState("fail"); (window as unknown as { turnstile?: TurnstileApi }).turnstile?.reset(); }
  }

  if (state === "done")
    return (
      <div className="success" role="status">
        <svg className="success-mark" width="40" height="40" viewBox="0 0 40 40" aria-hidden><circle cx="20" cy="20" r="19" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="m12.5 20.5 5 5 10-11" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        <h3>Thank you — your demo request is in.</h3>
        <p style={{ color: "var(--c-ink-2)" }}>Our team will reach out within one working day to schedule your guided LAWSOME walkthrough.</p>
      </div>
    );

  return (
    <form className="form" onSubmit={onSubmit} onFocus={onStart} noValidate aria-label="Request a live demo">
      <div className="two">
        <label>Full name<input name="name" autoComplete="name" aria-invalid={!!errors.name} />{errors.name && <span className="err">{errors.name}</span>}</label>
        <label>Work email<input name="email" type="email" autoComplete="email" aria-invalid={!!errors.email} />{errors.email && <span className="err">{errors.email}</span>}</label>
      </div>
      <label>Law firm<input name="firm" autoComplete="organization" aria-invalid={!!errors.firm} />{errors.firm && <span className="err">{errors.firm}</span>}</label>
      <div className="two">
        <label>Your role<select name="role" defaultValue="" aria-invalid={!!errors.role}><option value="" disabled>Select…</option>{ROLES.map((r) => <option key={r}>{r}</option>)}</select>{errors.role && <span className="err">{errors.role}</span>}</label>
        <label>Phone (optional)<input name="phone" type="tel" autoComplete="tel" aria-invalid={!!errors.phone} />{errors.phone && <span className="err">{errors.phone}</span>}</label>
      </div>
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden style={{ position: "absolute", left: "-9999px", height: 0, width: 0, opacity: 0 }} />
      {/* Two separate consents, neither pre-ticked. The first is needed to answer this request; the second is optional and never bundled with it. */}
      <label className="consent"><input type="checkbox" name="consent_followup" defaultChecked={false} aria-invalid={!!errors.consent} />
        <span>I agree that LAWSOME may contact me to arrange this demo and process the details above for that purpose, as described in the {PRIVACY_LINK}.</span></label>
      {errors.consent && <span className="err">{errors.consent}</span>}
      <label className="consent"><input type="checkbox" name="consent_marketing" defaultChecked={false} />
        <span>(Optional) I also agree to receive LAWSOME product news and offers by email.</span></label>
      <p className="hint" style={{ fontSize: "0.85em", color: "var(--c-ink-2)" }}>You can withdraw either consent at any time, as easily as you gave it: use <a href={WITHDRAW_URL} style={{ textDecoration: "underline" }}>the withdrawal form</a> (it takes one email confirmation) or the unsubscribe link in any email.</p>
      {TURNSTILE_SITE_KEY && <div className="cf-turnstile" data-sitekey={TURNSTILE_SITE_KEY} data-theme="light" />}
      {errors.captcha && <span className="err" role="alert">{errors.captcha}</span>}
      <button className="btn btn-primary" disabled={state === "sending"}>{state === "sending" ? "Sending…" : "See LAWSOME in Action"}</button>
      {state === "fail" && <span className="err" role="alert">Something went wrong. Please try again, or email us directly.</span>}
    </form>
  );
}
