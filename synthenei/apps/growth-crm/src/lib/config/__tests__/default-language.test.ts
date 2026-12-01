import { describe, expect, it } from "vitest";
import { validateOverrides } from "../types";

describe("branding.defaultLanguage (AUD-143)", () => {
  it("accepts a supported locale", () => {
    const r = validateOverrides({ v: 1, branding: { defaultLanguage: "ta" } });
    expect(r.issues).toEqual([]);
    expect(r.value.branding?.defaultLanguage).toBe("ta");
  });
  it("rejects anything else", () => {
    const r = validateOverrides({ v: 1, branding: { defaultLanguage: "fr" } }, { strict: true });
    expect(r.issues.length).toBeGreaterThan(0);
    expect(r.value.branding?.defaultLanguage).toBeUndefined();
  });
});
