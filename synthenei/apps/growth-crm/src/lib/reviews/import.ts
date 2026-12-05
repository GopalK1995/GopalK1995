// Owner import of the business's own reviews from CSV or pasted spreadsheet rows. Pure: nothing is invented; a row that cannot be
// read is rejected with its row number, never guessed. Imported rows have no integration and an "import:" external id, which is both
// the "Imported" label and the duplicate key.
import { createHash } from "node:crypto";
import { ImportError, parseCsvText } from "@/lib/import/parse";

export const IMPORT_PREFIX = "import:";
export const MAX_IMPORT_ROWS = 2000;
export const MAX_IMPORT_BYTES = 900_000;   // under the server action body limit
const MAX_AUTHOR = 200, MAX_TEXT = 5000, MAX_REPLY = 4096;

export interface ImportRow { externalId: string; rating: number; author: string | null; text: string | null; reviewedAt: string | null; reply: string | null }
export type RowProblem = "rating" | "date" | "too_long" | "no_content";
export type FileProblem = "empty" | "unreadable" | "too_big" | "too_many_rows" | "too_many_columns" | "no_rating_column";
export type ParsedImport = { ok: true; rows: ImportRow[]; rejected: { rowNo: number; reason: RowProblem }[]; repeated: number } | { ok: false; code: FileProblem };

const HEADERS = {
  rating: ["rating", "stars", "star rating", "star_rating", "starrating"],
  author: ["reviewer", "reviewer name", "reviewer_name", "name", "author", "customer"],
  text: ["review", "review text", "review_text", "text", "comment"],
  date: ["date", "review date", "review_date", "reviewed at", "reviewed_at", "created", "createtime"],
  reply: ["reply", "owner reply", "owner_reply", "response", "reply text"],
} as const;

const WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5 };
/** "5", "4.0", "3 stars", "FIVE", "4/5". Anything else, including 4.5, is not a Google star rating. */
export function parseRating(v: string): number | null {
  const s = v.trim().toLowerCase();
  if (WORDS[s]) return WORDS[s]!;
  const m = /^([1-5])(?:\.0)?(?:\s*(?:\/\s*5|stars?))?$/.exec(s);
  return m ? Number(m[1]) : null;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const monthOf = (s: string) => MONTHS.indexOf(s.slice(0, 3).toLowerCase()) + 1;
/** yyyy-mm-dd (optionally with a time), dd/mm/yyyy (day first), "3 Nov 2026", "Nov 3, 2026". Date only is kept as midday UTC. Null = unreadable. */
export function parseReviewDate(v: string, now: Date = new Date()): string | null {
  const s = v.trim();
  let y = 0, m = 0, d = 0, hit: RegExpExecArray | null;
  if ((hit = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:$|[T ])/.exec(s))) [y, m, d] = [Number(hit[1]), Number(hit[2]), Number(hit[3])];
  else if ((hit = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s))) [d, m, y] = [Number(hit[1]), Number(hit[2]), Number(hit[3])];
  else if ((hit = /^(\d{1,2})[ -]([A-Za-z]{3,9})\.?,?[ -](\d{4})$/.exec(s))) [d, m, y] = [Number(hit[1]), monthOf(hit[2]!), Number(hit[3])];
  else if ((hit = /^([A-Za-z]{3,9})\.? (\d{1,2}),? (\d{4})$/.exec(s))) [m, d, y] = [monthOf(hit[1]!), Number(hit[2]), Number(hit[3])];
  else return null;
  const day = new Date(Date.UTC(y, m - 1, d, 12));
  if (y < 2000 || m < 1 || day.getUTCMonth() !== m - 1 || day.getUTCDate() !== d) return null;
  if (day.getTime() > now.getTime() + 36 * 3600e3) return null;
  if (/[T ]\d{1,2}:\d{2}.*(Z|[+-]\d{2}:?\d{2})$/.test(s)) { const t = Date.parse(s); if (!Number.isNaN(t)) return new Date(t).toISOString(); }
  return day.toISOString();
}

const norm = (v: string | null) => (v ?? "").normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();
/** Same reviewer, day, stars and words = the same review. */
export function importKey(r: { rating: number; author: string | null; text: string | null; reviewedAt: string | null }): string {
  return IMPORT_PREFIX + createHash("sha256").update(JSON.stringify([norm(r.author), r.reviewedAt?.slice(0, 10) ?? "", r.rating, norm(r.text)])).digest("hex").slice(0, 32);
}

export function parseReviewImport(input: string, now: Date = new Date()): ParsedImport {
  if (!input.trim()) return { ok: false, code: "empty" };
  if (Buffer.byteLength(input, "utf8") > MAX_IMPORT_BYTES) return { ok: false, code: "too_big" };
  let sheet;
  try { sheet = parseCsvText(input, MAX_IMPORT_ROWS); }
  catch (e) {
    if (e instanceof ImportError) return { ok: false, code: e.code === "unsupported" ? "unreadable" : e.code };
    throw e;
  }
  const col = (names: readonly string[]) => sheet.headers.find((h) => names.includes(h.toLowerCase()));
  const cols = { rating: col(HEADERS.rating), author: col(HEADERS.author), text: col(HEADERS.text), date: col(HEADERS.date), reply: col(HEADERS.reply) };
  if (!cols.rating) return { ok: false, code: "no_rating_column" };
  const rows = new Map<string, ImportRow>(), rejected: { rowNo: number; reason: RowProblem }[] = [];
  let repeated = 0;
  for (const r of sheet.rows) {
    const get = (k?: string) => (k ? (r.cells[k] ?? "").trim() : "");
    const bad = (reason: RowProblem) => rejected.push({ rowNo: r.rowNo, reason });
    const rating = parseRating(get(cols.rating));
    if (rating === null) { bad("rating"); continue; }
    const author = get(cols.author) || null, text = get(cols.text) || null, reply = get(cols.reply) || null, rawDate = get(cols.date);
    if (!author && !text) { bad("no_content"); continue; }
    if ((author?.length ?? 0) > MAX_AUTHOR || (text?.length ?? 0) > MAX_TEXT || (reply?.length ?? 0) > MAX_REPLY) { bad("too_long"); continue; }
    const reviewedAt = rawDate ? parseReviewDate(rawDate, now) : null;
    if (rawDate && !reviewedAt) { bad("date"); continue; }
    const row = { rating, author, text, reviewedAt, reply };
    const externalId = importKey(row);
    if (rows.has(externalId)) { repeated++; continue; }
    rows.set(externalId, { externalId, ...row });
  }
  return { ok: true, rows: [...rows.values()], rejected, repeated };
}
