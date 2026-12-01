import { describe, expect, it } from "vitest";
import { SETTINGS_NAV, settingsLanding, settingsMenuFor } from "../nav";
import { SETTINGS_TABS } from "@/lib/auth/roles";
import type { Role } from "@/lib/data/types";

const ROLES: Role[] = ["owner", "sales_manager", "data", "sales_rep", "marketing", "viewer"];
const flat = (r: Role) => settingsMenuFor(r).flatMap((s) => s.items);

describe("settings menu (AUD-126)", () => {
  it("has exactly the five sections, in order, for the owner", () => {
    expect(settingsMenuFor("owner").map((s) => s.label)).toEqual(["Workspace", "Team", "Integrations", "Privacy", "Billing"]);
  });
  it("lists every configuration page once, so each job has one route", () => {
    const hrefs = flat("owner").map((i) => i.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
    for (const l of SETTINGS_NAV) expect(hrefs, l.href).toContain(l.href);
  });
  it("never lists a tab the role cannot open, and drops the Deal stages tab where Pipelines replaces it", () => {
    for (const r of ROLES) for (const i of flat(r)) if (i.tab) expect(SETTINGS_TABS[r]).toContain(i.tab);
    expect(flat("owner").map((i) => i.href)).not.toContain("/settings?tab=pipeline");
  });
  it("opens /settings on a real page for every role that has any settings, never on the members stub", () => {
    expect(settingsLanding("owner")).toBe("/settings?tab=config");
    for (const r of ROLES) { const l = settingsLanding(r); if (l) expect(l).not.toBe("/settings?tab=users"); }
    expect(settingsLanding("sales_rep")).toBe("/settings/notifications");
  });
});
