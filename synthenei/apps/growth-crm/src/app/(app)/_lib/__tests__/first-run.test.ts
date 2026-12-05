import { describe, expect, it } from "vitest";
import { buildChecklist, pending, TARGET_HREF } from "../first-run";

const can = { settings: true, importData: true, integrations: true };
const base = { hasTarget: false, leadCount: 0, connected: false, memberCount: 1, can };

describe("first-run checklist (AUD-133)", () => {
  it("a brand-new workspace has four open steps", () => {
    const s = buildChecklist(base);
    expect(s.map((x) => x.id)).toEqual(["target", "import", "connect", "invite"]);
    expect(pending(s)).toBe(4);
  });
  it("is driven by real state", () => {
    const s = buildChecklist({ ...base, hasTarget: true, leadCount: 12, connected: true, memberCount: 3 });
    expect(s.every((x) => x.done)).toBe(true);
    expect(pending(s)).toBe(0);
  });
  it("leaves out a step whose state could not be read instead of guessing", () => {
    const ids = buildChecklist({ ...base, connected: null, memberCount: null }).map((x) => x.id);
    expect(ids).toEqual(["target", "import"]);
  });
  it("shows only the steps the role can act on", () => {
    expect(buildChecklist({ ...base, can: { settings: false, importData: true, integrations: false } }).map((x) => x.id)).toEqual(["import"]);
    expect(buildChecklist({ ...base, can: { settings: false, importData: false, integrations: false } })).toEqual([]);
  });
  it("every step links somewhere, done or not, and the target goes to the monthly-target field (UX2-02)", () => {
    const s = buildChecklist({ ...base, hasTarget: true, leadCount: 3, connected: true, memberCount: 2 });
    expect(s.every((x) => x.href.startsWith("/"))).toBe(true);
    expect(s.find((x) => x.id === "target")?.href).toBe(TARGET_HREF);
    expect(TARGET_HREF).toBe("/settings?tab=config&section=data#monthly-target");
  });
});
