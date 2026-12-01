// Typed database errors. Repositories throw DbError; server actions map it with runAction (src/lib/actions/result.ts).
export type DbErrorCode = "denied" | "not_found" | "conflict" | "invalid" | "unique" | "error";

export interface PgErrorLike { code?: string; message?: string; details?: string | null; hint?: string | null }

export class DbError extends Error {
  code: DbErrorCode;
  detail?: string;
  current?: unknown;
  /** Set when the database refused a write for a plan or organisation reason (migration 0038: seat limit). runAction turns it into the authz message key. */
  reason?: "plan_limit";
  constructor(code: DbErrorCode, message?: string, opts?: { detail?: string; current?: unknown; reason?: "plan_limit" }) {
    super(message ?? code);
    this.name = "DbError";
    this.code = code;
    this.detail = opts?.detail;
    this.current = opts?.current;
    this.reason = opts?.reason;
  }
}

const CODE_MAP: Record<string, DbErrorCode> = {
  "42501": "denied",
  PGRST116: "not_found",
  "23505": "unique",
  P0409: "conflict",
  "23514": "invalid",
  "22P02": "invalid",
  "23502": "invalid",
  "23503": "invalid",
  P0402: "denied", // seat_limit_reached (0038)
};

/** null in, null out; otherwise a DbError. `message` is just the code; the original text goes to `detail`. */
export function mapPgError(e: PgErrorLike | null | undefined): DbError | null {
  if (!e) return null;
  const code = (e.code && CODE_MAP[e.code]) || "error";
  const reason = e.code === "P0402" || /seat_limit_reached/.test(e.message ?? "") ? "plan_limit" : undefined;
  return new DbError(code, code, { detail: [e.message, e.details].filter(Boolean).join(": ") || undefined, reason });
}

export function throwIfError(e: PgErrorLike | null | undefined): void {
  const m = mapPgError(e);
  if (m) throw m;
}

/**
 * True when PostgREST/Postgres says the called function (or this argument list) does not exist: PGRST202, 42883, or the matching text.
 * Used to feature-detect a migration that is written but not yet applied, so the caller can fall back to the previous contract.
 */
export function isMissingFunction(e: PgErrorLike | null | undefined): boolean {
  if (!e) return false;
  return e.code === "PGRST202" || e.code === "42883" || /could not find the function|function .* does not exist/i.test(e.message ?? "");
}
