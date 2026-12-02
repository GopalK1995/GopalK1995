import { describe, expect, it } from "vitest";
import { LEAD_AGE_BOUNDS, OVERDUE_BOUNDS, RESPONSE_BOUNDS, ageDays, bucketize, crossCount, daysOverdue, median, responseMinutes } from "../chart-data";

const NOW = Date.parse("2026-12-02T10:00:00Z");
const ago = (h: number) => new Date(NOW - h * 3600e3).toISOString();

describe("bucketize", () => {
  it("counts into half-open bounds and reports what it skipped, never as 0", () => {
    const { counts, skipped } = bucketize([1, 3, 4, 14, 15, 31, 90, null, undefined, Number.NaN], OVERDUE_BOUNDS);
    expect(counts).toEqual([2, 2, 1, 2]);
    expect(skipped).toBe(3);
  });
});

describe("daysOverdue / ageDays", () => {
  it("is null for missing, bad or not-yet-due dates; at least 1 once late", () => {
    expect(daysOverdue(null, NOW)).toBeNull();
    expect(daysOverdue("nope", NOW)).toBeNull();
    expect(daysOverdue(ago(-2), NOW)).toBeNull();
    expect(daysOverdue(ago(1), NOW)).toBe(1);
    expect(daysOverdue(ago(24 * 5), NOW)).toBe(5);
  });
  it("ageDays is fractional and null for the future or garbage", () => {
    expect(ageDays(ago(36), NOW)).toBeCloseTo(1.5, 5);
    expect(ageDays(ago(-1), NOW)).toBeNull();
    expect(ageDays("x", NOW)).toBeNull();
    expect(bucketize([ageDays(ago(2), NOW), ageDays(ago(24 * 10), NOW)], LEAD_AGE_BOUNDS).counts).toEqual([1, 0, 0, 1]);
  });
});

describe("median", () => {
  it("ignores non-finite values and is null when empty", () => {
    expect(median([5, 1, 3])).toBe(3);
    expect(median([1, 2, 3, 4])).toBe(2.5);
    expect(median([null, Number.NaN])).toBeNull();
  });
});

describe("crossCount", () => {
  it("counts cells, sorts rows by total and finds the max", () => {
    const g = crossCount([{ row: "A", col: "x" }, { row: "B", col: "x" }, { row: "B", col: "y" }, { row: "B", col: "y" }], ["x", "y", "z"]);
    expect(g.rows).toEqual(["B", "A"]);
    expect(g.cells.B.y).toBe(2);
    expect(g.max).toBe(2);
    expect(g.total).toBe(4);
  });
});

describe("responseMinutes", () => {
  it("measures inbound to the next real reply and ignores queued, simulated, failed and notes", () => {
    const conv = { messages: [
      { from: "lead" as const, at: ago(5) }, { from: "note" as const, at: ago(4.9) }, { from: "us" as const, at: ago(4.8), status: "queued" },
      { from: "us" as const, at: ago(4), status: "sent" },
      { from: "lead" as const, at: ago(3) }, { from: "us" as const, at: ago(2.5), status: "failed" },
    ] };
    expect(responseMinutes([conv])).toEqual([60]);
    expect(bucketize([60], RESPONSE_BOUNDS).counts).toEqual([0, 0, 1, 0, 0]);
  });
  it("is empty when nothing was answered", () => {
    expect(responseMinutes([{ messages: [{ from: "lead", at: ago(1) }] }])).toEqual([]);
    expect(responseMinutes([])).toEqual([]);
  });
});
