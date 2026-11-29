import { beforeEach, describe, expect, it } from "vitest";
import { backHref, neighbours, readListContext, saveListContext } from "../list-context";

describe("lead list context (AUD-141)", () => {
  beforeEach(() => sessionStorage.clear());
  it("round-trips the list and gives Back its filters", () => {
    saveListContext(["a", "b", "c"], "view=hot&stage=new");
    const c = readListContext();
    expect(c).toEqual({ ids: ["a", "b", "c"], qs: "view=hot&stage=new" });
    expect(backHref(c)).toBe("/leads?view=hot&stage=new");
  });
  it("Back is plain /leads with no saved list", () => {
    expect(backHref(readListContext())).toBe("/leads");
    expect(backHref({ ids: [], qs: "" })).toBe("/leads");
  });
  it("prev/next within the list, none at the ends or when the lead is not in it", () => {
    const c = { ids: ["a", "b", "c"], qs: "" };
    expect(neighbours(c, "b")).toEqual({ prev: "a", next: "c", pos: 2, total: 3 });
    expect(neighbours(c, "a")?.prev).toBeNull();
    expect(neighbours(c, "c")?.next).toBeNull();
    expect(neighbours(c, "zzz")).toBeNull();
    expect(neighbours(null, "a")).toBeNull();
  });
  it("ignores corrupt storage", () => {
    sessionStorage.setItem("gcrm.leads.list", "{bad");
    expect(readListContext()).toBeNull();
    sessionStorage.setItem("gcrm.leads.list", JSON.stringify({ ids: [1], qs: "" }));
    expect(readListContext()).toBeNull();
  });
});
