// AUD-071 (SEC-036, BE-031): optimistic locking is mandatory on PATCH and DELETE.
// The client sends the version it last read as `expected_version` (PATCH body, or DELETE query string) or as an
// `If-Match` header (`"3"`, `W/"3"` or `3`). Without one the API answers 428 Precondition Required instead of
// silently overwriting whatever is stored (last-write-wins).
import { ApiError } from "./errors";

/** Parses an If-Match value that holds one version number. `*` and multi-value lists are not accepted. */
export function parseIfMatch(v: string | null | undefined): number | null {
  if (!v) return null;
  const m = /^\s*(?:W\/)?"?(\d{1,9})"?\s*$/.exec(v);
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

export interface VersionSources { headerIfMatch?: string | null; body?: number | null | undefined; query?: string | null }

/** The version the client says it read, from the body, the query string or If-Match (in that order). Null when absent. */
export function clientVersion(s: VersionSources): number | null {
  if (typeof s.body === "number") return s.body;
  if (s.query != null && /^\d{1,9}$/.test(s.query) && Number(s.query) > 0) return Number(s.query);
  return parseIfMatch(s.headerIfMatch);
}

/** Returns the client's version, or throws 428 naming the current version so the fix is one step. */
export function requireVersion(s: VersionSources, current: unknown): number {
  const v = clientVersion(s);
  if (v != null) return v;
  const cur = typeof current === "number" ? current : Number(current);
  throw new ApiError("precondition_required", "This request must say which version of the record you read. Send expected_version (PATCH body or DELETE query string) or an If-Match header, using the record's `version` from GET.", {
    extra: Number.isFinite(cur) ? { current_version: cur } : {},
  });
}
