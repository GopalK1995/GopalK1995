import { describe, expect, it } from "vitest";
import { dayInRange, parseRange, rangeKeyOf, relabelWindow, resolveRange } from "../date-range";
import { leadsInWindow, windowBounds } from "../data/lead-window";

// 26 Nov 2026 12:30 UTC = 18:00 IST. 31 Mar 2027 19:00 UTC = 1 Apr 2027 00:30 IST (new financial year already).
const NOW = "2026-11-26T12:30:00Z";

describe("date range presets (AUD-165, IST days, today included)", () => {
  it("reads ?range= and falls back to 30 days for anything unknown", () => {
    expect(rangeKeyOf("7d")).toBe("7d");
    expect(rangeKeyOf(["90d", "7d"])).toBe("90d");
    expect(rangeKeyOf("bogus")).toBe("30d");
    expect(rangeKeyOf(undefined)).toBe("30d");
  });
  it("rolling presets cover N IST days ending today", () => {
    const r = parseRange("7d", NOW);
    expect(r).toMatchObject({ key: "7d", days: 7, from: "2026-11-20", to: "2026-11-26", short: "7 days", prior: "prior 7 days" });
    expect(r.label).toContain("Last 7 days (IST)");
    expect(parseRange("90d", NOW).from).toBe("2026-08-29");
  });
  it("this month runs from the 1st to today", () => {
    const r = parseRange("mtd", NOW);
    expect(r).toMatchObject({ days: 26, from: "2026-11-01", to: "2026-11-26", short: "this month" });
  });
  it("financial year runs from 1 April, and the IST date decides which year", () => {
    const r = parseRange("fy", NOW);
    expect(r).toMatchObject({ from: "2026-04-01", to: "2026-11-26", short: "FY 2026-27", days: 240 });
    const edge = resolveRange("fy", "2027-03-31T19:00:00Z"); // already 1 Apr in IST
    expect(edge).toMatchObject({ from: "2027-04-01", to: "2027-04-01", days: 1, short: "FY 2027-28", prior: "prior 1 day" });
  });
  it("the day count matches the shared lead window bounds exactly (same IST midnight)", () => {
    for (const key of ["7d", "30d", "90d", "mtd", "fy"] as const) {
      const r = resolveRange(key, NOW);
      const { startMs } = windowBounds(NOW, r.days);
      expect(new Date(startMs + 330 * 60e3).toISOString().slice(0, 10)).toBe(r.from);
    }
  });
  it("a lead created at 23:30 IST on the last day counts, 00:30 IST the day before the window does not", () => {
    const r = resolveRange("7d", NOW);
    const leads = [{ createdAt: "2026-11-20T18:00:00Z", campaignId: null }, /* 21 Nov 23:30 IST */ { createdAt: "2026-11-19T19:00:00Z", campaignId: null } /* 20 Nov 00:30 IST */, { createdAt: "2026-11-19T17:00:00Z", campaignId: null } /* 19 Nov 22:30 IST: outside */];
    expect(leadsInWindow(leads, NOW, { days: r.days })).toHaveLength(2);
  });
  it("dayInRange is inclusive", () => {
    const r = resolveRange("7d", NOW);
    expect(dayInRange("2026-11-20", r)).toBe(true);
    expect(dayInRange("2026-11-26", r)).toBe(true);
    expect(dayInRange("2026-11-19", r)).toBe(false);
  });
  it("relabels a tile that names 30 days, leaves other labels alone", () => {
    expect(relabelWindow("New leads, 30 days", parseRange("mtd", NOW))).toBe("New leads, this month");
    expect(relabelWindow("Won this month", parseRange("7d", NOW))).toBe("Won this month");
  });
  it("an invalid now never throws", () => {
    expect(resolveRange("30d", "not a date").days).toBe(30);
  });
});

import { tiles } from "../../app/(app)/analytics/_lib/home";
import { kpiSeries } from "../../app/(app)/campaigns/_lib/marketing";
import type { Lead } from "../data/types";

const lead = (id: string, createdAt: string, campaignId: string | null = "c1") => ({ id, createdAt, campaignId, firstResponseMins: null, stage: "new" }) as unknown as Lead;
describe("page widgets follow the chosen range (AUD-165)", () => {
  // 3 leads: 2 days ago, 20 days ago, 50 days ago (IST days, now = 26 Nov 18:00 IST)
  const leads = [lead("a", "2026-11-24T06:00:00Z"), lead("b", "2026-11-06T06:00:00Z"), lead("c", "2026-10-07T06:00:00Z")];
  const base = { leads, deals: [], days: [], stages: {}, now: NOW, slaHours: 24, converted: () => false, rooms: null };
  it("Home tile 'new leads' counts the range and compares with the same length before", () => {
    const v = (rangeDays?: number) => tiles(["new"], { ...base, rangeDays })[0];
    expect(v().value).toBe(2); // default 30 days
    expect(v(7).value).toBe(1);
    expect(v(90).value).toBe(3);
    expect(v(7).delta).toBeUndefined() ; // prior 7 days has 0 leads: no ratio, never Infinity
  });
  it("Campaigns KPI series uses the same window for the current and prior period", () => {
    expect(kpiSeries([], leads, [], NOW, undefined, 7).cur.leads).toBe(1);
    expect(kpiSeries([], leads, [], NOW, undefined, 30).cur.leads).toBe(2);
    expect(kpiSeries([], leads, [], NOW, undefined, 30).prev.leads).toBe(1); // 50 days ago falls in days 31..60
    expect(kpiSeries([], leads, [], NOW).cur.leads).toBe(2); // default stays 30
  });
});
