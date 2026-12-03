// Browser Sentry, loaded as its own chunk and only when a public DSN was present at build time (otherwise a no-op).
import { sentryOptions } from "./sentry-init";

let ready: Promise<typeof import("@sentry/nextjs") | null> | null = null;

export function browserSentry() {
  // Literal process.env access: Next inlines it into the client bundle.
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
  if (!dsn) return Promise.resolve(null);
  return (ready ??= import("@sentry/nextjs").then((S) => { S.init({ ...sentryOptions(dsn), tracesSampleRate: 0 }); return S; }).catch(() => null));
}

/** Errors caught by a React boundary never reach window.onerror, so the boundary sends them itself. */
export function captureBoundaryError(error: unknown, id: string): void {
  void browserSentry().then((S) => S?.captureException(error, { tags: { error_id: id } }));
}
