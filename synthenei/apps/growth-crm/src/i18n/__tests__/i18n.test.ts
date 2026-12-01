import { describe, it, expect } from "vitest";
import { messagesFor, mergeMessages } from "../layering";
import { intlTag, parseAcceptLanguage, resolveLocale } from "../config";
import { BASE } from "../registry";
import { formatters } from "@/lib/format";
import review from "../../../messages/ta/_review.json";

const get = (m: unknown, path: string): unknown => path.split(".").reduce<unknown>((a, k) => (a as Record<string, unknown> | undefined)?.[k], m);

describe("messagesFor layering precedence", () => {
  it("base < preset < tenant locale override < metadata labels", () => {
    const m = messagesFor("ta", {
      presetVocabulary: { common: { save: "PRESET", edit: "PRESET-EDIT" } },
      vocabulary: { i18n: { ta: { common: { save: "TENANT-TA" } }, en: { common: { save: "TENANT-EN" } } } },
    }, { stage_won: { en: "Won", ta: "வென்றது" }, only_en: { en: "Only" } });
    expect(get(m, "common.save")).toBe("TENANT-TA");
    expect(get(m, "common.edit")).toBe("PRESET-EDIT");
    expect(get(m, "common.cancel")).toBe(get(BASE.ta, "common.cancel"));
    expect(get(m, "labels.stage_won")).toBe("வென்றது");
    expect(get(m, "labels.only_en")).toBe("Only");
  });
  it("English is the default and untouched without config", () => {
    expect(messagesFor("en")).toEqual(BASE.en);
  });
  it("missing Tamil key falls back to English", () => {
    const m = messagesFor("ta", undefined, undefined, { en: { x: { a: "A", b: "B" } }, ta: { x: { a: "அ" } } });
    expect(get(m, "x.a")).toBe("அ");
    expect(get(m, "x.b")).toBe("B");
  });
  it("mergeMessages does not mutate inputs", () => {
    const a = { n: { k: "1" } }; mergeMessages(a, { n: { k: "2" } });
    expect(a.n.k).toBe("1");
  });
});

describe("locale resolution", () => {
  it("cookie, then profile, then Accept-Language, then en", () => {
    expect(resolveLocale("en", "ta", "ta", true)).toBe("en");
    expect(resolveLocale("ta", "en", "en", true)).toBe("ta");
    expect(resolveLocale(null, "ta", "en", true)).toBe("ta");
    expect(resolveLocale(null, null, "ta-IN,ta;q=0.9,en;q=0.8", true)).toBe("ta");
    expect(resolveLocale(null, null, "fr-FR", true)).toBe("en");
    expect(resolveLocale("fr", "de", undefined, true)).toBe("en");
    expect(resolveLocale()).toBe("en");
  });
  it("Tamil stays off while the review gate is closed, and does not fall through to another source", () => {
    expect(resolveLocale("ta", "ta", "ta", false)).toBe("en");
    expect(resolveLocale("ta", "en", null, false)).toBe("en");
  });
  it("parseAcceptLanguage honours q-values, region tags and unsupported languages", () => {
    expect(parseAcceptLanguage("en-GB;q=0.5, ta-IN;q=0.9")).toBe("ta");
    expect(parseAcceptLanguage("EN-in,ta;q=0.2")).toBe("en");
    expect(parseAcceptLanguage("ta;q=0")).toBeNull();
    expect(parseAcceptLanguage("hi, fr;q=0.8")).toBeNull();
    expect(parseAcceptLanguage("")).toBeNull();
    expect(parseAcceptLanguage(null)).toBeNull();
  });
  it("html lang tags are en-IN and ta-IN", () => {
    expect(intlTag("en")).toBe("en-IN");
    expect(intlTag("ta")).toBe("ta-IN");
  });
});

describe("Tamil drafts", () => {
  it("every ta key is flagged _review and has an en counterpart", () => {
    expect(review._review).toBe(true);
    // Walk the trees in parallel (keys may themselves contain dots, e.g. "chip.not_available").
    const walk = (ta: unknown, rv: unknown, en: unknown, path: string) => {
      if (ta && typeof ta === "object") {
        for (const [k, v] of Object.entries(ta)) walk(v, (rv as Record<string, unknown> | undefined)?.[k], (en as Record<string, unknown> | undefined)?.[k], `${path}.${k}`);
      } else { expect(rv, path).toBe(true); expect(en, path).toBeTypeOf("string"); }
    };
    for (const ns of Object.keys(BASE.ta)) walk(BASE.ta[ns], (review.keys as Record<string, unknown>)[ns], BASE.en[ns], ns);
  });
});

describe("formatters", () => {
  const norm = (s: string) => s.replace(/ /g, " ");
  it("INR lakh/crore grouping in en-IN and ta-IN", () => {
    expect(norm(formatters("en").inr(1234567))).toBe("₹12,34,567");
    expect(norm(formatters("ta").inr(1234567))).toBe("₹12,34,567");
    expect(formatters("en").number(10000000)).toBe("1,00,00,000");
  });
  it("dates render in IST", () => {
    expect(formatters("en").time("2026-01-01T00:00:00Z")).toMatch(/5:30/);
  });
});

describe("tenant default language (AUD-143)", () => {
  it("sits between the profile and Accept-Language", async () => {
    const { resolveLocale } = await import("../config");
    expect(resolveLocale(null, null, "en-GB", true, "ta")).toBe("ta");
    expect(resolveLocale(null, "en", "ta", true, "ta")).toBe("en");
    expect(resolveLocale("en", "ta", null, true, "ta")).toBe("en");
    expect(resolveLocale(null, null, "en", true, "bogus")).toBe("en");
    expect(resolveLocale(null, null, null, false, "ta")).toBe("en");
  });
});
