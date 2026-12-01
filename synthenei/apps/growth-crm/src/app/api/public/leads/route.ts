// Public lead intake: POST /api/public/leads (AUD-151). The browser form posts here instead of calling the submit_lead RPC with the anon key.
// All logic lives in src/lib/leads/public-intake.ts. CORS: only origins listed in LEAD_INTAKE_ALLOWED_ORIGINS (comma separated) are echoed.
import { NextResponse, type NextRequest } from "next/server";
import { clientKey } from "@/lib/security/rate-limit";
import { handleIntake, runtimeDeps } from "@/lib/leads/public-intake";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 15;

const MAX_BODY = 16 * 1024;

function cors(req: NextRequest): Record<string, string> {
  const origin = req.headers.get("origin");
  const allowed = (process.env.LEAD_INTAKE_ALLOWED_ORIGINS ?? "").split(",").map((x) => x.trim().replace(/\/$/, "")).filter(Boolean);
  const base: Record<string, string> = { "cache-control": "no-store", vary: "Origin" };
  if (origin && allowed.includes(origin.replace(/\/$/, ""))) return { ...base, "access-control-allow-origin": origin, "access-control-allow-methods": "POST, OPTIONS", "access-control-allow-headers": "content-type", "access-control-max-age": "600" };
  return base;
}

export const OPTIONS = (req: NextRequest) => new NextResponse(null, { status: 204, headers: cors(req) });

export async function POST(req: NextRequest) {
  const h = cors(req);
  const len = req.headers.get("content-length");
  if (len && Number(len) > MAX_BODY) return NextResponse.json({ error: "Invalid request" }, { status: 413, headers: h });
  let body: unknown;
  try {
    const text = await req.text();
    if (text.length > MAX_BODY) throw new Error("big");
    body = JSON.parse(text);
  } catch { return NextResponse.json({ error: "Invalid request" }, { status: 400, headers: h }); }
  try {
    const r = await handleIntake({ body, ip: clientKey(req.headers), userAgent: req.headers.get("user-agent"), referer: req.headers.get("referer"), defaultWorkspace: process.env.LEAD_INTAKE_WORKSPACE }, await runtimeDeps());
    return NextResponse.json(r.json, { status: r.status, headers: { ...h, ...(r.headers ?? {}) } });
  } catch {
    console.error("[lead-intake] failed");
    return NextResponse.json({ error: "Could not save your request. Please try again." }, { status: 500, headers: h });
  }
}
