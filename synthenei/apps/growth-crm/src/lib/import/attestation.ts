// Consent attestation for imports (AUD-099, PRIV-038). Pure: safe in server and client bundles.
// A "yes" in a consent column proves nothing by itself. It becomes consent only when the person importing states where it came from,
// when it was given and the wording the people saw; each grant then gets its own consent_log row.
import { z } from "zod";
import type { ConsentPurpose } from "@/lib/privacy/types";

/** Lead columns a file may carry that mean consent. They are never written to the lead as plain values. */
export const CONSENT_COLUMNS: Readonly<Record<string, ConsentPurpose>> = { consent_marketing: "marketing_email", consent_whatsapp: "whatsapp" };

export const ATTEST_SOURCE_MIN = 3, ATTEST_SOURCE_MAX = 120, ATTEST_WORDING_MIN = 10, ATTEST_WORDING_MAX = 500;

/** Today in the business time zone (IST), so a consent given this morning is not "in the future". */
export const todayIst = (now: number = Date.now()): string => new Date(now + 5.5 * 3600_000).toISOString().slice(0, 10);

const realDate = (s: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(s);
};

export const attestationSchema = z.object({
  source: z.string().trim().min(ATTEST_SOURCE_MIN).max(ATTEST_SOURCE_MAX),
  date: z.string().refine(realDate).refine((d) => d >= "2000-01-01" && d <= todayIst()),
  wording: z.string().trim().min(ATTEST_WORDING_MIN).max(ATTEST_WORDING_MAX),
  confirmed: z.literal(true),
});
export type ConsentAttestation = z.infer<typeof attestationSchema>;

/** Splits a planned record into the plain columns and what its consent columns claim. */
export function splitConsent(record: Record<string, unknown>): { record: Record<string, unknown>; yes: ConsentPurpose[]; no: ConsentPurpose[] } {
  const rest: Record<string, unknown> = {};
  const yes: ConsentPurpose[] = [], no: ConsentPurpose[] = [];
  for (const [k, v] of Object.entries(record)) {
    const purpose = Object.hasOwn(CONSENT_COLUMNS, k) ? CONSENT_COLUMNS[k] : undefined;
    if (!purpose) rest[k] = v;
    else if (v === true) yes.push(purpose);
    else if (v === false) no.push(purpose);
  }
  return { record: rest, yes, no };
}

export const mapsConsent = (mapping: Record<string, string>): boolean => Object.values(mapping).some((k) => Object.hasOwn(CONSENT_COLUMNS, k));
