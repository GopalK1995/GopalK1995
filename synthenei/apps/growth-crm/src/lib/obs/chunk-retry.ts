// A page whose JavaScript file failed to arrive cannot be re-rendered in place: only a full reload fetches it again.
// Live, 4 Dec 2026 03:38:21Z: /settings/roles, five chunk requests closed by the client (499), ChunkLoadError, a reload worked.
export const RELOAD_GAP_MS = 60_000;

export const isChunkError = (e: { name?: string; message?: string }): boolean =>
  e.name === "ChunkLoadError" || /Loading (CSS )?chunk \S+ failed|Failed to fetch dynamically imported module|Importing a module script failed/i.test(e.message ?? "");

/** True at most once per page per minute, and only when online. Without storage the answer is no: never risk a reload loop. */
export function claimChunkReload(path: string, now = Date.now()): boolean {
  try {
    if (navigator.onLine === false) return false;
    const key = `gcrm.chunk-reload:${path}`;
    if (now - Number(window.sessionStorage.getItem(key) ?? 0) < RELOAD_GAP_MS) return false;
    window.sessionStorage.setItem(key, String(now));
    return true;
  } catch { return false; }
}
