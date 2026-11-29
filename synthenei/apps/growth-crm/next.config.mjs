import { createRequire } from "node:module";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { buildSecurityHeaders } from "./src/lib/security/headers.mjs";

const appHost = (() => { try { return process.env.APP_BASE_URL ? new URL(process.env.APP_BASE_URL).host : ""; } catch { return ""; } })();

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // AUD-038: trace from this app folder, not from whichever parent holds another lockfile (avoids the inferred-workspace-root warning and a bloated bundle).
  outputFileTracingRoot: dirname(fileURLToPath(import.meta.url)),
  devIndicators: false,
  // Parallel dev servers: NEXT_DIST_DIR=.next-<agent> npx next dev -p <port>
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // AUD-070 (SEC-032): Server Actions are only accepted from this site. Next already compares Origin with Host; add the
  // APP_BASE_URL host explicitly (proxies). Origin-less action POSTs are rejected in src/middleware.ts.
  experimental: { serverActions: { allowedOrigins: appHost ? [appHost] : [] } },
  // T009: security headers (CSP report-only until verified in a browser; see src/lib/security/headers.mjs)
  async headers() {
    return [{ source: "/:path*", headers: buildSecurityHeaders(process.env) }];
  },
};

// T009: Sentry wrapper only when a DSN exists; otherwise the config is returned untouched (no-op).
const dsn = process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN;
// @sentry/nextjs is CommonJS: load it with require, and only when a DSN exists.
const withSentry = dsn ? createRequire(import.meta.url)("@sentry/nextjs").withSentryConfig : null;
export default withSentry
  ? withSentry(nextConfig, { org: process.env.SENTRY_ORG, project: process.env.SENTRY_PROJECT, authToken: process.env.SENTRY_AUTH_TOKEN, silent: true, telemetry: false })
  : nextConfig;
