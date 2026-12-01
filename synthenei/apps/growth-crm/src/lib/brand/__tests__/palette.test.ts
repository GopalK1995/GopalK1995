// @vitest-environment node
// AUD-146 / AUD-178: one accent formula, one hue resolver, one injection format.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { BRAND_FORMULA, SEMANTIC_BAND, SEMANTIC_HUES, SURFACE, accentCss, brandContrastChecks, brandRootCss, hueOf, normaliseHue, passesContrast, resolveBrandHue, semanticCollision } from "../palette";
import { readTokens } from "@/components/ui/contrast";

const SRC = join(__dirname, "..", "..", "..");
const css = readFileSync(join(SRC, "styles", "tokens.css"), "utf8");
const tokens = readTokens(css.replace(/\/\*[\s\S]*?\*\//g, ""));
const ALL = Array.from({ length: 360 }, (_, h) => h);

describe("formula mirrors tokens.css", () => {
  const num = (v: string) => { const m = /oklch\(\s*([\d.]+)\s+([\d.]+)\s+/.exec(v)!; return [Number(m[1]), Number(m[2])]; };
  const pairs: [keyof typeof BRAND_FORMULA, string][] = [["accent", "--accent"], ["accentInk", "--accent-ink"], ["accentOnNavy", "--accent-on-navy"], ["ring", "--ring"], ["navy900", "--navy-900"], ["navyInk", "--navy-ink"]];
  it.each(pairs)("%s equals %s in tokens.css", (key, token) => expect(num(tokens[token]!)).toEqual([...BRAND_FORMULA[key]]));
  it("surface matches --surface", () => expect(num(tokens["--surface"]!)).toEqual([SURFACE[0], SURFACE[1]]));
  it("status hues match the status tokens", () => {
    const hue = (v: string) => Number(/oklch\(\s*[\d.]+\s+[\d.]+\s+([\d.]+)/.exec(v)![1]);
    expect(hue(tokens["--danger"]!)).toBe(SEMANTIC_HUES.danger);
    expect(hue(tokens["--warn"]!)).toBe(SEMANTIC_HUES.warn);
    expect(hue(tokens["--success"]!)).toBe(SEMANTIC_HUES.success);
    expect(hue(tokens["--info"]!)).toBe(SEMANTIC_HUES.info);
  });
});

describe("the formula is written once", () => {
  const walk = (dir: string, out: string[] = []): string[] => {
    for (const n of readdirSync(dir)) {
      const p = join(dir, n);
      if (statSync(p).isDirectory()) { if (n !== "node_modules" && n !== "__tests__") walk(p, out); }
      else if (/\.(tsx?|css)$/.test(n)) out.push(p);
    }
    return out;
  };
  it("no source file outside palette.ts and tokens.css builds an accent oklch string or restates the brand tokens", () => {
    const bad = walk(SRC).filter((f) => !/(palette\.ts|tokens\.css)$/.test(f)).filter((f) => {
      const s = readFileSync(f, "utf8");
      return /oklch\(0\.52 0\.15 \$\{/.test(s) || /"--accent-on-navy":\s*`oklch/.test(s) || /style\.setProperty\("--brand-h"/.test(s) || /:root\{--brand-h:\$\{/.test(s);
    }).map((f) => relative(SRC, f));
    expect(bad).toEqual([]);
  });
  it("there is no empty inline boot script", () => {
    expect(readFileSync(join(SRC, "components", "shell", "providers.tsx"), "utf8")).not.toMatch(/brandBootScript/);
  });
});

describe("stored brand colours are read tolerantly", () => {
  it("round-trips our own oklch string", () => { for (const h of [0, 27, 245, 359]) expect(hueOf(accentCss(h))).toBe(h); });
  it("reads legacy hex, bare numbers and garbage", () => {
    expect(hueOf("#ff0000")).toBe(0);
    expect(hueOf("#0F8B8D")).toBeGreaterThan(170);
    expect(hueOf(120)).toBe(120);
    expect(hueOf("red")).toBe(245);
    expect(hueOf(null)).toBe(245);
    expect(hueOf("oklch(0.5 0.1 200deg)")).toBe(200);
  });
  it("normalises out-of-range numbers", () => {
    expect(normaliseHue(360)).toBe(0);
    expect(normaliseHue(-10)).toBe(350);
    expect(normaliseHue("abc")).toBe(245);
    expect(normaliseHue(Number.NaN, 12)).toBe(12);
  });
});

describe("resolveBrandHue (owner decision: auto-adjust and warn)", () => {
  it("keeps readable hues away from status colours untouched, with no warning", () => {
    for (const h of [0, 5, 245, 300, 330, 359]) expect(resolveBrandHue(h)).toMatchObject({ hue: h, adjusted: false, warning: null });
  });
  it("moves a hue that sits on a status colour to the nearest safe hue and explains why", () => {
    for (const [name, sh] of Object.entries(SEMANTIC_HUES)) {
      const r = resolveBrandHue(sh);
      expect(r.adjusted, name).toBe(true);
      expect(r.hue).not.toBe(sh);
      expect(semanticCollision(r.hue)).toBeNull();
      expect(Math.abs(r.hue - sh)).toBeLessThanOrEqual(SEMANTIC_BAND + 1);
      expect(r.warning).toContain(name);
      expect(r.warning).toContain(String(r.hue));
    }
  });
  it("for every hue 0-359 the result is safe, readable, close, and a fixed point", () => {
    for (const h of ALL) {
      const r = resolveBrandHue(h);
      expect(semanticCollision(r.hue), `hue ${h}`).toBeNull();
      expect(passesContrast(r.hue), `hue ${h}`).toBe(true);
      const d = Math.abs(((r.hue - h + 540) % 360) - 180);
      expect(d, `hue ${h} moved ${d}`).toBeLessThanOrEqual(SEMANTIC_BAND + 1);
      expect(resolveBrandHue(r.hue).adjusted).toBe(false);
      expect(r.adjusted).toBe(r.hue !== h);
    }
  });
  it("brand contrast holds at every hue (text 4.5:1, focus ring 3:1)", () => {
    let checked = 0;
    for (const h of ALL) for (const c of brandContrastChecks(h)) { expect(c.value, `${c.key} at ${h}`).toBeGreaterThanOrEqual(c.min); checked++; }
    expect(checked).toBe(360 * 5);
  });
});

describe("injection format", () => {
  it("is one :root rule with the resolved hue, plus any allow-listed extras", () => {
    expect(brandRootCss(245)).toBe(":root{--brand-h:245;}");
    expect(brandRootCss(27)).toBe(`:root{--brand-h:${resolveBrandHue(27).hue};}`);
    expect(brandRootCss(10, "--font-ui:x;")).toBe(":root{--brand-h:10;--font-ui:x;}");
    expect(brandRootCss("</style><script>")).toBe(":root{--brand-h:245;}");
  });
});
