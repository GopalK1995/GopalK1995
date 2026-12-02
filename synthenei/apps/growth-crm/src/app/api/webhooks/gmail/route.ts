// The platform Gmail Pub/Sub push endpoint: POST <APP_BASE_URL>/api/webhooks/gmail, authenticated with Google's OIDC bearer token.
// All logic lives in lib/connectors/verify/gmail-platform. See docs/runbooks/gmail-push-setup.md.
import { NextResponse, type NextRequest } from "next/server";
import { clientKey } from "@/lib/security/rate-limit";
import { gmailPlatformPost, type GmailPlatformDeps } from "@/lib/connectors/verify/gmail-platform";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 10;

const fail = (status: number) => NextResponse.json({ ok: false }, { status, headers: { "cache-control": "no-store" } });

export async function POST(req: NextRequest) {
  let deps: GmailPlatformDeps;
  try { deps = (await import("@/lib/connectors/verify/runtime")).gmailPlatformDeps(); } catch { return fail(404); }
  const cl = req.headers.get("content-length");
  try {
    const r = await gmailPlatformPost(deps, { headers: req.headers, contentLength: cl && /^\d+$/.test(cl) ? Number(cl) : null, ip: clientKey(req.headers), readBody: () => req.text() });
    return new Response(null, { status: r.status, headers: r.headers });
  } catch { deps.log.error("gmail_push_failed"); return fail(500); }
}
