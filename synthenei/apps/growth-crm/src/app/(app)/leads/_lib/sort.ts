// Server-side sort for the leads list: key + direction from the URL, with a stable tie-break (AUD-124).
export type LeadSortKey = "score" | "touch" | "name" | "created";
export type LeadSortDir = "asc" | "desc";

/** First-click direction per column: best score first, longest-untouched first, A to Z. */
export const DEFAULT_DIR: Record<LeadSortKey, LeadSortDir> = { score: "desc", touch: "asc", name: "asc", created: "desc" };

export function parseLeadSort(sort: string | undefined, dir: string | undefined, hotView: boolean): { key: LeadSortKey; dir: LeadSortDir } {
  const key: LeadSortKey = sort === "score" || sort === "touch" || sort === "name" ? sort : hotView ? "score" : "created";
  const d: LeadSortDir = dir === "asc" || dir === "desc" ? dir : DEFAULT_DIR[key];
  return { key, dir: d };
}

type Sortable = { id: string; name: string; score: number; lastTouchAt: string; createdAt: string };

export function sortLeads<T extends Sortable>(list: T[], key: LeadSortKey, dir: LeadSortDir): T[] {
  const sign = dir === "asc" ? 1 : -1;
  const cmp = (a: T, b: T): number => {
    switch (key) {
      case "score": return a.score - b.score;
      case "touch": return a.lastTouchAt.localeCompare(b.lastTouchAt);
      case "name": return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
      default: return a.createdAt.localeCompare(b.createdAt);
    }
  };
  return [...list].sort((a, b) => sign * cmp(a, b) || a.id.localeCompare(b.id));
}

/** Next sort a header click should request: same column flips, a new column starts at its own default. */
export function nextLeadSort(current: { key: string; dir: LeadSortDir }, clicked: LeadSortKey): LeadSortDir {
  return current.key === clicked ? (current.dir === "asc" ? "desc" : "asc") : DEFAULT_DIR[clicked];
}
