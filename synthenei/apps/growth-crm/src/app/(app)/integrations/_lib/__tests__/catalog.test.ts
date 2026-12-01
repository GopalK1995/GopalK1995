import { describe, expect, it } from "vitest";
import { actionOf, filterRows, groupByCategory, initials, PLANNED_CONNECTORS, plannedRows, statusOf, summarize } from "../catalog";

describe("integrations catalogue view logic", () => {
  it("maps every chip state to one of three status words", () => {
    const all = ["not_available", "needs_vendor_approval", "needs_client_credentials", "not_configured", "available", "sandbox", "needs_attention", "error", "disconnected", "connected"] as const;
    for (const c of all) expect(["connected", "attention", "not_connected"]).toContain(statusOf(c));
    expect(statusOf("sandbox")).toBe("connected");
    expect(statusOf("error")).toBe("attention");
    expect(statusOf("not_configured")).toBe("not_connected");
  });
  it("offers Connect only when the code exists and the platform allows it, otherwise Request access", () => {
    expect(actionOf({ chip: "available", registered: true })).toBe("connect");
    expect(actionOf({ chip: "disconnected", registered: true })).toBe("connect");
    expect(actionOf({ chip: "available", registered: false })).toBe("request");
    expect(actionOf({ chip: "needs_vendor_approval", registered: true })).toBe("request");
    expect(actionOf({ chip: "connected", registered: true })).toBe("manage");
    expect(actionOf({ chip: "needs_attention", registered: true })).toBe("reconnect");
  });
  it("lists Swiggy and EazyDiner (not built yet) as Not connected requests for hospitality, and never twice", () => {
    expect(PLANNED_CONNECTORS.map((p) => p.id)).toEqual(expect.arrayContaining(["swiggy", "eazydiner"]));
    const rows = plannedRows("hospitality", new Set());
    expect(rows.map((r) => r.id)).toEqual(["swiggy", "eazydiner"]);
    for (const r of rows) { expect(statusOf(r.chip)).toBe("not_connected"); expect(actionOf(r)).toBe("request"); expect(r.registered).toBe(false); }
    expect(plannedRows("hospitality", new Set(["swiggy"])).map((r) => r.id)).toEqual(["eazydiner"]);
    expect(plannedRows("legal", new Set())).toEqual([]);
  });
  it("summarises, filters and groups", () => {
    const rows = [{ name: "Gmail", category: "email", status: "connected" as const, chip: "connected" as const }, { name: "GA4", category: "analytics", status: "not_connected" as const, chip: "available" as const }];
    expect(summarize(rows)).toEqual({ total: 2, connected: 1, attention: 0, not_connected: 1 });
    expect(filterRows(rows, { q: "ga", status: "", category: "" })).toHaveLength(1);
    expect(filterRows(rows, { q: "", status: "connected", category: "" })[0]!.name).toBe("Gmail");
    expect(groupByCategory(rows).map((g) => g.category)).toEqual(["email", "analytics"]);
    expect(initials("Google Ads")).toBe("GA");
  });
});
