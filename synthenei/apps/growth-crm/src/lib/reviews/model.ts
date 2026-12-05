// What the Reviews page shows, computed from the workspace's `reviews` rows. Pure.
export type ReviewSource = "google" | "imported";
export type ReplyState = "replied" | "draft" | "pending_approval" | "approved" | "failed" | "none";
export interface ReviewItem { id: string; rating: number | null; author: string | null; text: string | null; reviewedAt: string | null; source: ReviewSource; reply: ReplyState; replyText: string | null }

type R = Record<string, unknown>;
const str = (v: unknown): string | null => (typeof v === "string" && v ? v : null);
export function toItem(r: R): ReviewItem {
  const external = str(r.external_reply), status = str(r.reply_status) ?? "none";
  const reply: ReplyState = status === "posted" || external ? "replied" : status === "draft" || status === "pending_approval" || status === "approved" || status === "failed" ? status : "none";
  return {
    id: String(r.id), rating: typeof r.rating === "number" ? r.rating : null, author: str(r.author_name), text: str(r.review_text), reviewedAt: str(r.reviewed_at),
    source: !r.integration_id && String(r.external_id ?? "").startsWith("import:") ? "imported" : "google",
    reply, replyText: external ?? (status === "posted" ? str(r.reply_draft) : null),
  };
}

const norm = (v: string | null) => (v ?? "").replace(/\s+/g, " ").trim().toLowerCase();
const same = (r: ReviewItem) => JSON.stringify([norm(r.author), r.rating, norm(r.text)]);
/** Once Google sync brings in a review that had been imported, the Google copy wins and the imported one is not counted twice. Newest first, undated last. */
export function mergeReviews(items: ReviewItem[]): ReviewItem[] {
  const fromGoogle = new Set(items.filter((i) => i.source === "google").map(same));
  const t = (i: ReviewItem) => (i.reviewedAt ? Date.parse(i.reviewedAt) : 0);
  return items.filter((i) => i.source === "google" || !fromGoogle.has(same(i))).sort((a, b) => t(b) - t(a) || a.id.localeCompare(b.id));
}

export interface ReviewSummary { total: number; rated: number; average: number | null; byStar: Record<1 | 2 | 3 | 4 | 5, number>; imported: number }
export function summarise(items: ReviewItem[]): ReviewSummary {
  const byStar = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let sum = 0, rated = 0, imported = 0;
  for (const i of items) {
    if (i.source === "imported") imported++;
    if (i.rating && i.rating >= 1 && i.rating <= 5) { byStar[i.rating as 1] += 1; sum += i.rating; rated++; }
  }
  return { total: items.length, rated, average: rated ? sum / rated : null, byStar, imported };
}
export const starFilter = (v: unknown): 1 | 2 | 3 | 4 | 5 | null => (typeof v === "string" && /^[1-5]$/.test(v) ? (Number(v) as 1) : null);
