// The list the rep came from (AUD-141): ordered ids plus the list's query string, kept in sessionStorage so the lead page
// can offer Back (filters kept) and Previous / Next within that exact list. Per tab, never sent to the server, ids only.
const KEY = "gcrm.leads.list";
const CAP = 1000;
export type ListContext = { ids: string[]; qs: string };

export function saveListContext(ids: string[], qs: string): void {
  try { sessionStorage.setItem(KEY, JSON.stringify({ ids: ids.slice(0, CAP), qs } satisfies ListContext)); } catch { /* private mode or quota: the lead page falls back to plain Back */ }
}

export function readListContext(): ListContext | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<ListContext>;
    if (!Array.isArray(v.ids) || !v.ids.every((x) => typeof x === "string") || typeof v.qs !== "string") return null;
    return { ids: v.ids, qs: v.qs };
  } catch { return null; }
}

/** Where Back goes: /leads with the saved filters. */
export const backHref = (c: ListContext | null): string => (c && c.qs ? `/leads?${c.qs}` : "/leads");

/** Neighbours of `id` in the saved list; null when the lead is not in it (stale or direct visit). */
export function neighbours(c: ListContext | null, id: string): { prev: string | null; next: string | null; pos: number; total: number } | null {
  if (!c) return null;
  const i = c.ids.indexOf(id);
  if (i < 0) return null;
  return { prev: i > 0 ? c.ids[i - 1] : null, next: i < c.ids.length - 1 ? c.ids[i + 1] : null, pos: i + 1, total: c.ids.length };
}
