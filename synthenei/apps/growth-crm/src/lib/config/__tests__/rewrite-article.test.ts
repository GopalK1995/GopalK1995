import { describe, expect, it } from "vitest";
import { makeRewriter } from "../rewrite";

describe("noun rewrite keeps the article correct", () => {
  const rw = makeRewriter({ firm: { one: "account", many: "accounts" } }, { firm: { one: "venue", many: "venues" } })!;
  it("an account -> a venue", () => {
    expect(rw("Open a deal from an account's page")).toBe("Open a deal from a venue's page");
    expect(rw("An account and 3 accounts")).toBe("A venue and 3 venues");
  });
  it("a venue -> an office", () => {
    const r2 = makeRewriter({ firm: { one: "firm", many: "firms" } }, { firm: { one: "office", many: "offices" } })!;
    expect(r2("a firm")).toBe("an office");
  });
});
