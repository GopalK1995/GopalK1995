import { describe, expect, it } from "vitest";
import { nextLeadSort, parseLeadSort, sortLeads } from "../sort";

const L = (id: string, name: string, score: number, t: string, c = "2026-01-01") => ({ id, name, score, lastTouchAt: t, createdAt: c });
const rows = [L("a", "Bala", 40, "2026-03-01"), L("b", "anand", 90, "2026-01-01"), L("c", "Chitra", 90, "2026-02-01")];

describe("lead sort", () => {
  it("parses key and direction with per-column defaults", () => {
    expect(parseLeadSort("score", undefined, false)).toEqual({ key: "score", dir: "desc" });
    expect(parseLeadSort("score", "asc", false)).toEqual({ key: "score", dir: "asc" });
    expect(parseLeadSort("touch", "bogus", false)).toEqual({ key: "touch", dir: "asc" });
    expect(parseLeadSort(undefined, undefined, true)).toEqual({ key: "score", dir: "desc" });
    expect(parseLeadSort("zzz", "asc", false)).toEqual({ key: "created", dir: "asc" });
  });
  it("sorts both directions with a stable id tie-break", () => {
    expect(sortLeads(rows, "score", "desc").map((r) => r.id)).toEqual(["b", "c", "a"]);
    expect(sortLeads(rows, "score", "asc").map((r) => r.id)).toEqual(["a", "b", "c"]);
    expect(sortLeads(rows, "name", "asc").map((r) => r.id)).toEqual(["b", "a", "c"]);
    expect(sortLeads(rows, "touch", "desc").map((r) => r.id)).toEqual(["a", "c", "b"]);
  });
  it("does not mutate the input", () => {
    const copy = [...rows]; sortLeads(rows, "name", "desc"); expect(rows).toEqual(copy);
  });
  it("header click flips the active column and starts others at their default", () => {
    expect(nextLeadSort({ key: "score", dir: "desc" }, "score")).toBe("asc");
    expect(nextLeadSort({ key: "score", dir: "asc" }, "score")).toBe("desc");
    expect(nextLeadSort({ key: "created", dir: "desc" }, "score")).toBe("desc");
    expect(nextLeadSort({ key: "score", dir: "desc" }, "touch")).toBe("asc");
  });
});
