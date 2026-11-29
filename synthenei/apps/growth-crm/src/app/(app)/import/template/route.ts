// GET /import/template?object=lead|account|contact: an empty CSV whose first row is the column names the importer maps on its own
// (AUD-133). Headers only, no example rows, so a template can never be imported as fake data. Same permission as the import itself.
import { NextResponse } from "next/server";
import { AuthzError } from "@/lib/authz";
import { assertCan } from "@/lib/authz/load";
import { toCsv } from "@/lib/import/csv-guard";
import { WRITE_PERM } from "@/lib/import/targets";
import { importT, isImportObject, targetsOf } from "../_lib/server";

export const dynamic = "force-dynamic";
const HEADERS = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };

export async function GET(req: Request): Promise<Response> {
  const object = new URL(req.url).searchParams.get("object") ?? "lead";
  if (!isImportObject(object)) return NextResponse.json({ error: "unknown object" }, { status: 400, headers: HEADERS });
  try {
    await assertCan("leads.import");
    if (object !== "lead") await assertCan(WRITE_PERM[object]);
  } catch (e) {
    return NextResponse.json({ error: e instanceof AuthzError ? "forbidden" : "error" }, { status: e instanceof AuthzError ? 403 : 500, headers: HEADERS });
  }
  const targets = await targetsOf(object, await importT());
  // Required columns first, as the importer needs them; a lead also needs an email or a phone (see checkMapping).
  const cols = [...targets].sort((a, b) => Number(!!b.required) - Number(!!a.required));
  return new NextResponse(toCsv(cols.map((c) => c.label), [], { bom: true }), {
    status: 200, headers: { ...HEADERS, "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${object}-import-template.csv"` },
  });
}
