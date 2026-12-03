// Owner decision, 3 Dec 2026: the product is neutral by default; industry sets are opt-in; LAWSOME keeps its law wording.
import { describe, expect, it } from "vitest";
import { brandDefaults, presetOfTenant, resolveEffective } from "@/lib/config/resolve-pure";
import { toVerticalOverrides } from "@/lib/config/adapter";
import { PRESETS, resolveVocab, verticalOf, vocabFor, type Vocab } from "@/lib/vertical";

const LAW = /\blaw\b|\bfirms?\b|lawyer|court|advocate|LAWSOME|hearing|cause[- ]list|chambers|\bpartners?\b|Madurai|clerk|ecourts|pleading/i;
/** Every string the vocabulary can produce, copy functions included. */
function strings(v: unknown, path: string, out: [string, string][]): [string, string][] {
  if (typeof v === "string") out.push([path, v]);
  else if (typeof v === "function") {
    // Probe with an object that reads as a number, a string and a record, so any parameter shape renders.
    const probe = path.endsWith("snapRows") || path.endsWith("segments") ? [{ name: "Acme", where: "Town", lawyers: 3, size: "S", courts: "x1", practice: "x2", tier: "A" }] : [2, 2, 2, 2, 2];
    let r: unknown;
    try { r = (v as (...a: unknown[]) => unknown)(...probe); } catch { r = (v as (...a: unknown[]) => unknown)("Acme", "Acme", "Acme", "Acme", "Acme", "Acme", "Acme"); }
    strings(r, `${path}()`, out);
  } else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) strings(x, path ? `${path}.${k}` : k, out);
  return out;
}
const offenders = (v: Vocab) => strings({ ...v, id: undefined }, "", []).filter(([, s]) => LAW.test(s.replace(/in_house_excel|ecourts_[a-z_]+/g, "")));
const newTenant = (preset?: "restaurant") => ({ id: "acme-foods", config: toVerticalOverrides(resolveEffective("acme-foods", preset ? { preset } : undefined)) });

describe("neutral by default", () => {
  it("a new organisation gets the neutral set, with or without a loaded config", () => {
    expect(presetOfTenant("acme-foods")).toBe("blank");
    expect(verticalOf({ id: "acme-foods" })).toBe("general");
    for (const t of [{ id: "acme-foods" }, newTenant()]) {
      const v = vocabFor(t);
      expect(v.nav).toMatchObject({ leads: "Leads", accounts: "Accounts" });
      expect(v.la.demoBtn).toBe("Schedule meeting");
      expect(v.la.emailSubject("Acme", v.ld.unknownFirm)).toBe("Acme: next steps");
    }
  });
  it("no law-practice wording anywhere in the neutral or restaurant copy", () => {
    expect(offenders(resolveVocab(PRESETS.blank))).toEqual([]);
    expect(offenders(resolveVocab(PRESETS.restaurant))).toEqual([]);
  });
  it("the restaurant set speaks of guests, venues, bookings and visits", () => {
    const v = vocabFor(newTenant("restaurant"));
    expect(v.nav).toEqual({ leads: "Guests", accounts: "Venues", sell: "Bookings" });
    expect(v.ac.title).toBe("Venues");
    expect(v.la.demoBtn).toBe("Schedule visit");
    expect(v.dealStage.won).toBe("Booked");
    expect(v.tk.sub).toContain("visits");
    expect(verticalOf(newTenant("restaurant"))).toBe("general");
  });
});
describe("existing organisations keep their wording", () => {
  it("LAWSOME and Kaveri stay legal, Shola Mist stays a guesthouse", () => {
    for (const id of ["lawsome", "kaveri-demo"]) {
      expect(presetOfTenant(id)).toBe("legal");
      const v = vocabFor({ id, config: toVerticalOverrides(resolveEffective(id, undefined)) });
      expect(v.nav.accounts).toBe("Law firms");
      expect(v.id).toBe("legal");
    }
    expect(vocabFor({ id: "shola-mist" }).nav.leads).toBe("Enquiries");
    expect(brandDefaults("lawsome").name).toBe("LAWSOME");
  });
});
