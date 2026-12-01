import { describe, expect, it } from "vitest";
import { formatPhone, parsePhone, phoneDigits, phoneProblem, tidyPhoneInput } from "../phone";

describe("parsePhone: India", () => {
  it.each(["9876543210", "98765 43210", "+91 98765 43210", "+919876543210", "919876543210", "09876543210", "0091 98765 43210", "(+91) 98765-43210"])("accepts %s", (s) => {
    const p = parsePhone(s);
    expect(p.ok && p.e164).toBe("+919876543210");
  });
  it.each(["5876543210", "1234567890", "98765", "98765432100", "+91 12345 67890", "+91 98765 4321", "abc", "98765 43210 ext 5"])("rejects %s", (s) => {
    expect(parsePhone(s).ok).toBe(false);
  });
  it("explains a bad Indian mobile in plain words", () => {
    expect(phoneProblem("12345")).toMatch(/10 digit Indian mobile/);
    expect(phoneProblem("+91 12345 67890")).toMatch(/10 digit Indian mobile/);
    expect(phoneProblem("")).toBeNull();
    expect(phoneProblem("98765 43210")).toBeNull();
    expect(phoneProblem("9876x")).toMatch(/digits only/);
  });
});

describe("parsePhone: other countries", () => {
  it("applies each listed country's own rule", () => {
    expect(parsePhone("+1 415 555 2671").ok).toBe(true);
    expect(parsePhone("+1 115 555 2671").ok).toBe(false);
    expect(parsePhone("+44 7911 123456").ok).toBe(true);
    expect(parsePhone("+971 50 123 4567").ok).toBe(true);
    expect(parsePhone("+65 6123 4567").ok).toBe(true);
    expect(phoneProblem("+65 123 4567")).toMatch(/country code/);
  });
  it("accepts any country libphonenumber knows and rejects nonsense lengths", () => {
    const p = parsePhone("+81 90 1234 5678");
    expect(p.ok && p.e164).toBe("+819012345678");
    expect(parsePhone("+81 12").ok).toBe(false);
  });
});

describe("formatPhone", () => {
  it("shows +91 numbers with a space after the country code and after the first five digits", () => {
    expect(formatPhone("9876543210")).toBe("+91 98765 43210");
    expect(formatPhone("+919876543210")).toBe("+91 98765 43210");
    expect(formatPhone("+91 98765-43210")).toBe("+91 98765 43210");
  });
  it("groups other countries internationally and leaves invalid text untouched", () => {
    expect(formatPhone("+14155552671")).toBe("+1 415 555 2671");
    expect(formatPhone("+819012345678")).toBe("+81 90 1234 5678");
    expect(formatPhone("call after 5")).toBe("call after 5");
    expect(formatPhone(null)).toBe("");
  });
  it("tidyPhoneInput only rewrites a valid number; phoneDigits feeds tel: and wa.me links", () => {
    expect(tidyPhoneInput("98765 43210")).toBe("+91 98765 43210");
    expect(tidyPhoneInput("98765")).toBe("98765");
    expect(phoneDigits("+91 98765 43210")).toBe("919876543210");
    expect(phoneDigits("nope")).toBe("");
  });
});

describe("the shared Indian-mobile schema agrees with the parser for typed Indian numbers", () => {
  it.each(["9876543210", "98765 43210", "+91 98765 43210", "+919876543210", "5876543210", "1234567890", "98765", "+91 12345 67890"])("%s", async (s) => {
    const { phoneText } = await import("@/lib/validation/shared");
    const stored = phoneText().safeParse(s).success;
    // The schema also accepts a bare "91" prefix and rejects a leading 0, the parser is the more lenient of the two for 0 + 10 digits.
    expect(stored).toBe(parsePhone(s).ok);
  });
});
