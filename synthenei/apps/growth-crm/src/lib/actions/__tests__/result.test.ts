import { describe, expect, it } from "vitest";
import { runAction } from "../result";
import { mapPgError, throwIfError } from "@/lib/db/errors";

describe("runAction database refusals", () => {
  it("a seat-limit error (0038) becomes the plan_limit authz key", async () => {
    const r = await runAction(async () => { throwIfError({ code: "P0402", message: "seat_limit_reached" }); return { ok: true, message: "x" }; });
    expect(r).toMatchObject({ ok: false, code: "denied", message: "errors.authz.plan_limit" });
  });
  it("a plain permission error keeps the generic message", async () => {
    const r = await runAction(async () => { throwIfError({ code: "42501", message: "rls" }); return { ok: true, message: "x" }; });
    expect(r).toMatchObject({ ok: false, code: "denied", message: "You do not have permission to do that." });
    expect(mapPgError({ code: "42501" })?.reason).toBeUndefined();
  });
});
