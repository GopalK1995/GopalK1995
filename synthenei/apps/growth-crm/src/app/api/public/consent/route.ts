// POST /api/public/consent (AUD-117). Logic and the consent gate: src/lib/tracking/visitor-tracking.ts and migration 0048.
import { NextResponse, type NextRequest } from "next/server";
import { clientKey } from "@/lib/security/rate-limit";
import { handleConsent, runTrackingRoute, trackingCors } from "@/lib/tracking/visitor-tracking";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 10;

export const OPTIONS = (req: NextRequest) => new NextResponse(null, { status: 204, headers: trackingCors(req.headers.get("origin"), process.env.LEAD_INTAKE_ALLOWED_ORIGINS) });

export async function POST(req: NextRequest) {
  const r = await runTrackingRoute(req, handleConsent, clientKey(req.headers));
  return r.body ? NextResponse.json(r.body, { status: r.status, headers: r.headers }) : new NextResponse(null, { status: r.status, headers: r.headers });
}
