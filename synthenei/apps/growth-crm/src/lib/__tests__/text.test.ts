import { describe, expect, it } from "vitest";
import { capitalize, graphemes, initialsOf, langOf, sliceGraphemes, truncate } from "@/lib/text";
import { initials } from "@/lib/format";

describe("initialsOf (AUD-052)", () => {
  it("never returns punctuation: 'K(' bug", () => {
    expect(initialsOf("Kumar (Sales)")).toBe("KS");
    expect(initialsOf("Kumar (")).toBe("K");
    expect(initialsOf("(Sales) Kumar")).toBe("SK");
  });
  it("keeps whole Tamil clusters, no dangling vowel signs", () => {
    const r = initialsOf("குமார் ஸ்ரீ");
    expect(r).not.toBe("கஸ");
    expect(r.startsWith("கு")).toBe(true);
    for (const g of graphemes(r)) expect(g.length).toBeGreaterThan(0);
    expect(graphemes(initialsOf("கு.ரா")).length).toBeGreaterThanOrEqual(1);
  });
  it("handles emoji without a lone surrogate", () => {
    expect(initialsOf("👩🏽‍💻 Dev")).toBe("👩🏽‍💻D");
    expect(initialsOf("𝒜sha")).toBe("𝒜");
    expect(initialsOf("😀 Ravi")).not.toMatch(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/);
  });
  it("Latin: first and last word, upper-cased; empty is ?", () => {
    expect(initialsOf("asha mary rao")).toBe("AR");
    expect(initialsOf("  asha ")).toBe("A");
    expect(initialsOf("")).toBe("?");
    expect(initialsOf("--")).toBe("?");
    expect(initials("Arun Kumar")).toBe("AK");
  });
});

describe("truncate / sliceGraphemes", () => {
  it("cuts on cluster boundaries", () => {
    const ta = "தமிழ்நாடு".repeat(20);
    const s = sliceGraphemes(ta, 7);
    expect(graphemes(s)).toHaveLength(7);
    expect(ta.startsWith(s)).toBe(true);
    expect(truncate("😀😀😀😀", 3)).toBe("😀😀…");
    expect(truncate("short", 10)).toBe("short");
  });
  it("capitalize leaves Tamil alone", () => { expect(capitalize("leads")).toBe("Leads"); expect(capitalize("தொடர்புகள்")).toBe("தொடர்புகள்"); });
  it("langOf marks Tamil text only", () => { expect(langOf("குமார்")).toBe("ta"); expect(langOf("Kumar")).toBeUndefined(); expect(langOf(null)).toBeUndefined(); });
});
