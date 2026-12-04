// Browser reports (slow navigation, page-boundary error) into the server log, so a wait or crash seen only in the browser
// can be traced. Signed-in sessions only; stores nothing.
import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySession } from "@/lib/auth/session";
import { MAX_BODY, parseReport } from "@/lib/obs/client-report";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!(await verifySession((await cookies()).get(SESSION_COOKIE)?.value))) return new Response(null, { status: 401 });
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY) return new Response(null, { status: 413 });
  const report = parseReport(await req.text());
  if (!report) return new Response(null, { status: 400 });
  console.warn(`[client] ${JSON.stringify(report)}`);
  return new Response(null, { status: 204 });
}
