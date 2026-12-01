// Meta (WhatsApp Cloud, Marketing API): X-Hub-Signature-256 = "sha256=" + hex HMAC-SHA256(app secret, raw body).
import { hmac, safeEqual, stripPrefix, type Verifier } from "./util";

export const verify: Verifier = (raw, headers, secret) => {
  const sig = stripPrefix(headers.get("x-hub-signature-256"), "sha256=");
  return !!sig && !!secret && safeEqual(sig.toLowerCase(), hmac(secret, raw, "hex"));
};

/** True when the header matches an HMAC of the raw body under any PLATFORM app secret (current, previous during a rotation). Constant work per secret, no early exit. */
export function verifyPlatformSignature(raw: string, headers: Headers, secrets: string[]): boolean {
  let ok = false;
  for (const s of secrets) if (verify(raw, headers, s)) ok = true;
  return ok;
}
