// Phone numbers, India first (AUD-077). One place for parsing, validating and displaying. Pure functions, safe on server and client.
//
// India is strict: a 10 digit mobile starting 6 to 9, written with or without +91 / 91 / a leading 0 (libphonenumber's compact metadata
// is too loose for this, it accepts 1234567890). Any other country code is validated per country by libphonenumber, so a foreign
// contact can still be saved. Bare digits are always read as Indian.
import { parsePhoneNumberFromString } from "libphonenumber-js/min";

const IN_MOBILE = /^[6-9]\d{9}$/;

export type PhoneFailure = "empty" | "chars" | "india" | "country" | "length";
export type PhoneParse =
  | { ok: true; e164: string; iso: string | null; code: string; national: string; display: string }
  | { ok: false; reason: PhoneFailure };

const indiaDisplay = (n: string) => `+91 ${n.slice(0, 5)} ${n.slice(5)}`;

export function parsePhone(input: string): PhoneParse {
  const raw = (input ?? "").trim();
  if (!raw) return { ok: false, reason: "empty" };
  if (/[^0-9+()\-.\s]/.test(raw)) return { ok: false, reason: "chars" };
  let digits = raw.replace(/\D/g, "");
  let intl = raw.startsWith("+");
  if (!intl && digits.startsWith("00")) { digits = digits.slice(2); intl = true; }
  if (!digits) return { ok: false, reason: "chars" };
  if (!intl) {
    // No country given: an Indian number, written as 10 digits, 0 + 10 digits, or 91 + 10 digits.
    if (digits.length === 12 && digits.startsWith("91")) { /* already has the code */ }
    else if (digits.length === 11 && digits.startsWith("0")) digits = `91${digits.slice(1)}`;
    else if (digits.length === 10) digits = `91${digits}`;
    else return { ok: false, reason: "india" };
  }
  if (digits.startsWith("91")) {
    const national = digits.slice(2);
    if (!IN_MOBILE.test(national)) return { ok: false, reason: "india" };
    return { ok: true, e164: `+91${national}`, iso: "IN", code: "91", national, display: indiaDisplay(national) };
  }
  if (!/^[1-9]\d{6,14}$/.test(digits)) return { ok: false, reason: "length" };
  const p = parsePhoneNumberFromString(`+${digits}`);
  if (!p || !p.isValid()) return { ok: false, reason: "country" };
  return { ok: true, e164: p.number, iso: p.country ?? null, code: p.countryCallingCode, national: p.nationalNumber, display: p.formatInternational() };
}

/** Message for a bad number, or null when the input is empty or fine. */
export function phoneProblem(input: string): string | null {
  const p = parsePhone(input);
  if (p.ok || p.reason === "empty") return null;
  switch (p.reason) {
    case "chars": return "Use digits only, with an optional + at the start.";
    case "india": return "Enter a 10 digit Indian mobile number starting with 6, 7, 8 or 9.";
    case "country": return "That is not a valid number for that country code.";
    default: return "Enter the number with its country code, for example +91 98765 43210.";
  }
}

/** "+91 98765 43210" for Indian numbers, international grouping for others. Text that is not a valid number is returned as typed. */
export function formatPhone(stored: string | null | undefined): string {
  const raw = (stored ?? "").trim();
  if (!raw) return "";
  const p = parsePhone(raw);
  return p.ok ? p.display : raw;
}

/** The value to keep in the input after the user leaves it: display format when valid, otherwise exactly what they typed. */
export const tidyPhoneInput = (input: string): string => { const p = parsePhone(input); return p.ok ? p.display : input; };

/** Digits for tel:/wa.me links (no plus, no spaces). Empty when it cannot be a number. */
export const phoneDigits = (input: string): string => { const p = parsePhone(input); return p.ok ? p.e164.slice(1) : ""; };
