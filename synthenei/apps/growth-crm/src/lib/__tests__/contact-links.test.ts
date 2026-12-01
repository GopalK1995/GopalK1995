import { describe, expect, it } from "vitest";
import { telHref, toE164, waHref } from "../contact-links";

describe("contact links", () => {
  it("normalises Indian numbers to E.164 (+91 default)", () => {
    expect(toE164("98765 43210")).toBe("+919876543210");
    expect(toE164("+91 98765-43210")).toBe("+919876543210");
    expect(toE164("0091 9876543210")).toBe("+919876543210");
  });
  it("builds tel: and wa.me links", () => {
    expect(telHref("9876543210")).toBe("tel:+919876543210");
    expect(waHref("9876543210")).toBe("https://wa.me/919876543210");
  });
  it("no usable number means no link", () => {
    for (const v of [null, undefined, "", "   ", "abc", "12345"]) { expect(telHref(v)).toBeNull(); expect(waHref(v)).toBeNull(); }
  });
});
