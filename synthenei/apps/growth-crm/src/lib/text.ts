// Grapheme-safe text helpers (AUD-052). UTF-16 slicing splits Tamil vowel signs, ZWJ emoji and surrogate pairs, so every
// avatar initial and every display truncation goes through Intl.Segmenter. Locale-free: grapheme rules do not need a locale.

type Seg = { segment: string };
const segmenter: { segment(s: string): Iterable<Seg> } | null =
  typeof Intl !== "undefined" && "Segmenter" in Intl ? new (Intl as unknown as { Segmenter: new (l?: string, o?: { granularity: "grapheme" }) => { segment(s: string): Iterable<Seg> } }).Segmenter(undefined, { granularity: "grapheme" }) : null;

/** User-perceived characters. Falls back to code points where Intl.Segmenter is missing (never UTF-16 units). */
export function graphemes(s: string): string[] {
  if (!s) return [];
  return segmenter ? Array.from(segmenter.segment(s), (x) => x.segment) : Array.from(s);
}

/** First `n` graphemes. */
export function sliceGraphemes(s: string, n: number): string {
  return graphemes(s).slice(0, Math.max(0, n)).join("");
}

/** Truncate to at most `max` graphemes, ending in an ellipsis when cut (the ellipsis counts toward max). */
export function truncate(s: string, max: number, ellipsis = "…"): string {
  const g = graphemes(s);
  if (g.length <= max) return s;
  return g.slice(0, Math.max(0, max - 1)).join("").trimEnd() + ellipsis;
}

const LETTERISH = /^[\p{L}\p{N}\p{Extended_Pictographic}]/u;

/** First letter, digit or emoji grapheme of a word, or "" when it has none (punctuation such as "(" is skipped). */
function leadGrapheme(word: string): string {
  for (const g of graphemes(word)) if (LETTERISH.test(g)) return g;
  return "";
}

/**
 * Avatar initials: the first grapheme of the first and last word that has one, upper-cased (Latin only changes).
 * "Kumar (Sales)" -> "KS" (never "K("), Tamil names keep whole clusters (கு, ஸ்ரீ), "Asha" -> "A", "" -> "?".
 */
export function initialsOf(name: string): string {
  const words = (name ?? "").trim().split(/\s+/).filter(Boolean);
  const leads = words.map(leadGrapheme).filter(Boolean);
  if (!leads.length) return "?";
  const pick = leads.length > 1 ? [leads[0], leads[leads.length - 1]] : [leads[0]];
  return pick.join("").toUpperCase();
}

/** True when the text contains Tamil script: use to set lang="ta" on user-generated content that may be Tamil. */
export const hasTamil = (s: string | null | undefined): boolean => !!s && /[஀-௿]/.test(s);
/** lang attribute value for a piece of user text; undefined leaves the page language in force. */
export const langOf = (s: string | null | undefined): "ta" | undefined => (hasTamil(s) ? "ta" : undefined);

/** Upper-case the first grapheme (Tamil has no case, so it is returned unchanged). */
export const capitalize = (s: string): string => { const g = graphemes(s); return g.length ? g[0].toUpperCase() + g.slice(1).join("") : s; };
