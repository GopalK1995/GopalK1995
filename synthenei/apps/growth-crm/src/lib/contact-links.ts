// Click-to-call and WhatsApp links. Numbers are normalised to E.164 (India +91 when no country code is written);
// a number that cannot be normalised yields no link, so no button is ever shown for it.
import { normalisePhone } from "@/lib/import/phone";

export type ContactChannel = "call" | "whatsapp";

/** E.164 (+919876543210) or null. */
export function toE164(raw: string | null | undefined): string | null {
  return normalisePhone(raw ?? null);
}

/** tel: link for a dialler, or null when there is no usable number. */
export function telHref(raw: string | null | undefined): string | null {
  const n = toE164(raw);
  return n ? `tel:${n}` : null;
}

/** wa.me link (digits only, no plus sign, as WhatsApp requires), or null when there is no usable number. */
export function waHref(raw: string | null | undefined): string | null {
  const n = toE164(raw);
  return n ? `https://wa.me/${n.slice(1)}` : null;
}
