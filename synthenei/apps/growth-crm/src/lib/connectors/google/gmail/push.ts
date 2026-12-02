// Gmail push notifications (Google Pub/Sub): pure parsing. message.data is base64 JSON {emailAddress, historyId}. The notification is only
// a "something changed" signal: no mail content is in it, and the threads sync reads the mailbox with the connection's own grant.
type R = Record<string, unknown>;
const isObj = (v: unknown): v is R => !!v && typeof v === "object" && !Array.isArray(v);

/** Lower-cased mailbox address, or null when the value is not plausibly one. */
export function normaliseMailbox(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const e = v.trim().toLowerCase();
  return e.length <= 254 && /^[^\s@]+@[^\s@]+$/.test(e) ? e : null;
}
const historyOf = (v: unknown): string | null => {
  const s = typeof v === "number" && Number.isSafeInteger(v) ? String(v) : typeof v === "string" ? v : "";
  return /^\d{1,20}$/.test(s) ? s : null;
};
const decodeData = (v: unknown): R | null => {
  if (typeof v !== "string" || !v) return null;
  try { const j = JSON.parse(Buffer.from(v, "base64").toString("utf8")) as unknown; return isObj(j) ? j : null; } catch { return null; }
};

export interface GmailPush { messageId: string; emailAddress: string; historyId: string }
/** A Pub/Sub push envelope carrying a Gmail notification, or null when anything required is missing or malformed. */
export function decodeGmailPush(raw: string): GmailPush | null {
  let j: unknown;
  try { j = JSON.parse(raw); } catch { return null; }
  if (!isObj(j) || !isObj(j.message)) return null;
  const id = j.message.messageId ?? j.message.message_id;
  const data = decodeData(j.message.data);
  const emailAddress = normaliseMailbox(data?.emailAddress), historyId = historyOf(data?.historyId);
  if (typeof id !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(id) || !emailAddress || !historyId) return null;
  return { messageId: id, emailAddress, historyId };
}

/** What the platform endpoint stores in webhook_inbox: the history id only (no mailbox address, no envelope). */
export const storedPushBody = (p: GmailPush): string => JSON.stringify({ historyId: p.historyId });

/** The history id of a stored delivery: the platform endpoint's body, or the raw envelope kept by the per-connection receiver. */
export function historyIdOfStored(raw: string): string | null {
  let j: unknown;
  try { j = JSON.parse(raw); } catch { return null; }
  if (!isObj(j)) return null;
  return historyOf(j.historyId) ?? (isObj(j.message) ? historyOf(decodeData(j.message.data)?.historyId) : null);
}
