// The one typed door to PostgREST RPC. `fn` is a plain string on purpose: functions added by migrations that are not
// applied to the live schema yet (e.g. 0031, 0032, 0037) are absent from supabase/types.ts, and their call sites must
// keep compiling until the types are regenerated. This is the only place that widens `Db["rpc"]`.
import type { Db } from "./client";
import type { PgErrorLike } from "./errors";
import type { Qb } from "./query";

export interface RpcResult { data: unknown; error: PgErrorLike | null }
export type RpcFn = (fn: string, args?: Record<string, unknown>) => PromiseLike<RpcResult>;

export function rpcCall(db: Pick<Db, "rpc">, fn: string, args?: Record<string, unknown>): PromiseLike<RpcResult> {
  return (db.rpc as unknown as RpcFn).call(db, fn, args);
}

/** Same door, for the few callers that chain filters onto a set-returning function (`.select().order().limit()`). */
export function rpcBuilder(db: Pick<Db, "rpc">, fn: string, args?: Record<string, unknown>): Qb {
  return (db.rpc as unknown as (fn: string, args?: Record<string, unknown>) => Qb).call(db, fn, args);
}
