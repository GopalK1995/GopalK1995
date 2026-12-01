// Central log scrubber (AUD-085 / PRIV-049): every console.* call in server code goes through scrub() before it reaches Vercel logs,
// so a thrown Supabase error that echoes an email filter, a phone number or a ?token= URL cannot leak. Installed once from
// src/instrumentation.ts. Edge-safe (no Node imports).
import { scrub, scrubString } from "./scrub";

const LEVELS = ["log", "info", "warn", "error", "debug"] as const;
const FLAG = Symbol.for("synthan.consoleScrub");

/** One console argument, scrubbed. Errors become text (name, message, stack); class instances are flattened through JSON. */
export function scrubArg(a: unknown): unknown {
  if (typeof a === "string") return scrubString(a);
  if (a instanceof Error) return scrubString(`${a.name}: ${a.message}${a.stack ? `\n${a.stack.split("\n").slice(1).join("\n")}` : ""}`);
  if (a && typeof a === "object") {
    const proto = Object.getPrototypeOf(a);
    if (Array.isArray(a) || proto === Object.prototype || proto === null) return scrub(a);
    try { return scrub(JSON.parse(JSON.stringify(a))); } catch { return "[object]"; }
  }
  return a;
}

/** Wraps the console methods of `target` (default: the global console). Idempotent. Returns true when it installed. */
export function installConsoleScrub(target: Console = console): boolean {
  const t = target as unknown as Record<symbol, boolean>;
  if (t[FLAG]) return false;
  for (const level of LEVELS) {
    const original = target[level].bind(target);
    target[level] = (...args: unknown[]) => original(...args.map(scrubArg));
  }
  t[FLAG] = true;
  return true;
}
