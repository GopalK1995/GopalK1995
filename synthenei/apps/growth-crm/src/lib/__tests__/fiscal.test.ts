import { describe, expect, it } from "vitest";
import { fyKey, fyLabel, fyLabelOf, fyQuarter, fyRange, groupByFy } from "../fiscal";

describe("Indian financial year", () => {
  it("starts on 1 April and ends on 31 March (IST)", () => {
    expect(fyKey("2026-03-31T12:00:00+05:30")).toBe(2025);
    expect(fyKey("2026-04-01T00:00:00+05:30")).toBe(2026);
    expect(fyLabel("2026-11-26T10:00:00Z")).toBe("FY 2026-27");
    expect(fyLabel("2027-02-01T10:00:00Z")).toBe("FY 2026-27");
  });
  it("reads the IST day, not the UTC day", () => {
    // 31 Mar 2026 20:00 UTC is 1 Apr 01:30 IST: already the new year.
    expect(fyKey("2026-03-31T20:00:00Z")).toBe(2026);
    // 31 Mar 2026 18:00 UTC is 31 Mar 23:30 IST: still the old year.
    expect(fyKey("2026-03-31T18:00:00Z")).toBe(2025);
  });
  it("labels the century turn correctly", () => { expect(fyLabelOf(2099)).toBe("FY 2099-00"); expect(fyLabelOf(2008)).toBe("FY 2008-09"); });
  it("quarters", () => {
    expect([ "2026-04-10", "2026-07-10", "2026-10-10", "2027-01-10", "2027-03-31" ].map((d) => fyQuarter(`${d}T10:00:00+05:30`))).toEqual([1, 2, 3, 4, 4]);
  });
  it("range", () => { expect(fyRange(2026)).toEqual({ from: "2026-04-01", to: "2027-03-31" }); });
  it("invalid dates are null/empty", () => { expect(fyKey("nope")).toBeNull(); expect(fyLabel("nope")).toBe(""); expect(fyQuarter("nope")).toBeNull(); });
  it("groups rows ascending and skips bad dates", () => {
    const rows = [{ d: "2027-05-01T00:00:00Z" }, { d: "2026-01-05T00:00:00Z" }, { d: "2026-06-05T00:00:00Z" }, { d: "x" }, { d: null }];
    const g = groupByFy(rows, (r) => r.d);
    expect(g.map((x) => [x.label, x.rows.length])).toEqual([["FY 2025-26", 1], ["FY 2026-27", 1], ["FY 2027-28", 1]]);
  });
});
