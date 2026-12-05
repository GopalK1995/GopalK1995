import { describe, expect, it } from "vitest";
import { resolveEffective } from "../config/resolve-pure";
import { lead } from "../data/supabase/mappers";
import { vocabFor } from "../vertical";

const v = vocabFor({ id: "x", config: { preset: "restaurant" } });

describe("restaurant preset polish", () => {
  it("email draft names the workspace, omits a missing venue and assumes no meeting", () => {
    expect(v.la.emailSubject("LAWSOME", "")).toBe("LAWSOME: next steps");
    expect(v.la.emailBody("Asha", "LAWSOME")).not.toMatch(/today|discussed/i);
  });
  it("never shows a bare district word", () => {
    expect(v.ld.district("Chennai")).toBe("Chennai");
    expect(vocabFor({ id: "x", config: { preset: "legal" } }).ld.district("")).toBe("");
  });
  it("maps a channel without a label to unknown", () => {
    expect(lead({ lastTouchChannel: "other" }).lastTouch).toBe("unknown");
  });
  it("replaces the stored generic Demo done funnel step", () => {
    const c = resolveEffective("x", { v: 1, preset: "restaurant", vocabulary: { funnel: { demo_done: "Demo done" } } } as never);
    expect(c.vocabulary.funnel.demo_done).toBe("Visit done");
  });
});
