import { describe, expect, it } from "vitest";
import * as m from "../supabase/mappers";
import { CHANNEL_LABEL, icpMatch, istMonth, prevIstMonth, repMonth } from "../metrics";
import type { Deal, Lead } from "../types";

describe("no invented defaults (AUD-111)", () => {
  it("a lead with no recorded touch channel is Unknown, never Organic", () => {
    const l = m.lead({ id: "l1", fullName: "A B", status: "new" });
    expect(l.channel).toBe("unknown");
    expect(l.firstTouch).toBe("unknown");
    expect(l.lastTouch).toBe("unknown");
    expect(CHANNEL_LABEL.unknown).toBe("Unknown");
    expect(m.lead({ id: "l2", lastTouchChannel: "meta" }).channel).toBe("meta");
  });
  it("a demo target exists only when a sales_targets row sets one", () => {
    expect(m.teamMember({ userId: "u", role: "sales_rep" }, undefined, undefined, true).demoTarget).toBeUndefined();
    expect(m.teamMember({ userId: "u", role: "sales_rep" }, undefined, { wonValueInr: 1000, targetDemos: 0 }, true).demoTarget).toBeUndefined();
    expect(m.teamMember({ userId: "u", role: "sales_rep" }, undefined, { wonValueInr: 1000, targetDemos: 5 }, true).demoTarget).toBe(5);
  });
  it("month boundaries are IST: won 00:30 IST on 1 Nov counts in November, not October", () => {
    const wonAt = "2026-10-31T19:00:00.000Z"; // 2026-11-01 00:30 IST
    expect(istMonth(wonAt)).toBe("2026-11");
    expect(prevIstMonth("2026-01")).toBe("2025-12");
    const deal = { id: "d", stage: "won", value: 500, wonAt, ownerId: "u" } as unknown as Deal;
    expect(repMonth("u", [deal], [], [], "2026-11-10T06:00:00.000Z").won).toBe(500);
    expect(repMonth("u", [deal], [], [], "2026-10-31T10:00:00.000Z").won).toBe(0);
  });
  it("ICP does not depend on a seed-data email marker", () => {
    const l = { title: "Partner", email: "x@mail.example" } as unknown as Lead;
    expect(icpMatch(l)).toBe(true);
  });
});
