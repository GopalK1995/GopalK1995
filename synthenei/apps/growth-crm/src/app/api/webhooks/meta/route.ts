// The ONE Meta webhook endpoint for the shared platform app (AUD-065): GET = hub.challenge handshake, POST = signed deliveries routed
// to the owning workspace by Page / Instagram id (meta_assets). Callback URL for the Meta developer console: <APP_BASE_URL>/api/webhooks/meta.
// Raw body is read once; all logic lives in lib/connectors/verify/meta-platform. See docs/runbooks/meta-webhook-setup.md.
import { NextResponse, type NextRequest } from "next/server";
import { clientKey } from "@/lib/security/rate-limit";
import { metaPlatformGet, metaPlatformPost, type MetaPlatformDeps, type MetaPlatformReq, type MetaPlatformRes } from "@/lib/connectors/verify/meta-platform";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 10;

function toResponse(r: MetaPlatformRes): NextResponse | Response {
  if (r.text !== undefined) return new Response(r.text, { status: r.status, headers: r.headers });
  if (r.json !== undefined) return NextResponse.json(r.json, { status: r.status, headers: r.headers });
  return new Response(null, { status: r.status, headers: r.headers });
}

async function handle(method: "GET" | "POST", req: NextRequest) {
  let deps: MetaPlatformDeps;
  try { deps = (await import("@/lib/connectors/verify/runtime")).metaPlatformDeps(); } catch { return NextResponse.json({ ok: false }, { status: 404, headers: { "cache-control": "no-store" } }); }
  const url = new URL(req.url);
  const cl = req.headers.get("content-length");
  const r: MetaPlatformReq = { method, headers: req.headers, query: url.searchParams, contentLength: cl && /^\d+$/.test(cl) ? Number(cl) : null, ip: clientKey(req.headers), readBody: () => req.text() };
  try { return toResponse(method === "GET" ? await metaPlatformGet(deps, r) : await metaPlatformPost(deps, r)); }
  catch { deps.log.error("meta_platform_webhook_failed"); return NextResponse.json({ ok: false }, { status: 500, headers: { "cache-control": "no-store" } }); }
}

export const GET = (req: NextRequest) => handle("GET", req);
export const POST = (req: NextRequest) => handle("POST", req);
