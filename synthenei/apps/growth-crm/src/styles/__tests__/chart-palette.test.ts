// @vitest-environment node
// AUD-147/182: the chart palette is validated, not eyeballed. Every theme found in tokens.css (light = default, dark, any later one) is swept over all 360 brand hues.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CVD_MIN, GRAPHIC_MIN, NORMAL_MIN, SEQ_STEP_MIN, checkChartPalette, deltaE, minSeparation, themeNames, themeTokens } from "../palette-validator";
import { contrastRatio, oklchToRgb } from "@/components/ui/contrast";
import { MARKER_SHAPES } from "@/components/charts/marker";

const css = readFileSync(join(process.cwd(), "src/styles/tokens.css"), "utf8");
const ALL_HUES = Array.from({ length: 360 }, (_, h) => h);

describe("validator maths", () => {
  it("identical colours are 0 apart, black and white are far apart, and CVD collapses red and green", () => {
    expect(deltaE([0.5, 0.5, 0.5], [0.5, 0.5, 0.5], "normal")).toBe(0);
    expect(deltaE([0, 0, 0], [1, 1, 1], "normal")).toBeGreaterThan(90);
    const red = oklchToRgb(0.6, 0.2, 29), green = oklchToRgb(0.6, 0.2, 145);
    expect(deltaE(red, green, "deutan")).toBeLessThan(deltaE(red, green, "normal") * 0.6);
  });
  it("minSeparation names the closest pair", () => {
    const a = oklchToRgb(0.5, 0.1, 30), b = oklchToRgb(0.5, 0.1, 32), c = oklchToRgb(0.8, 0.1, 200);
    expect(minSeparation([a, c, b], ["normal"]).pair).toEqual([0, 2]);
  });
});

describe.each(themeNames(css))("chart palette, theme %s, all 360 hues", { timeout: 60_000 }, (theme) => {
  const report = checkChartPalette(themeTokens(css, theme), ALL_HUES);
  it("every series, other and muted colour is at least 3:1 against page and cards", () => {
    expect(report.contrast.min, `${report.contrast.token} at hue ${report.contrast.hue}`).toBeGreaterThanOrEqual(GRAPHIC_MIN);
  });
  it("any two categorical colours stay apart for normal vision", () => {
    expect(report.normal.min, `pair ${report.normal.pair} at hue ${report.normal.hue}`).toBeGreaterThanOrEqual(NORMAL_MIN);
  });
  it("any two categorical colours stay apart under protanopia, deuteranopia and tritanopia", () => {
    expect(report.cvd.min, `pair ${report.cvd.pair} (${report.cvd.kind}) at hue ${report.cvd.hue}`).toBeGreaterThanOrEqual(CVD_MIN);
  });
  it("the sequential ramp is at least 3:1 at every step and keeps one lightness direction", () => {
    expect(report.seqDirection).toBe(theme === "dark" ? "up" : "down");
    expect(report.seqContrast.min, `${report.seqContrast.token} at hue ${report.seqContrast.hue}`).toBeGreaterThanOrEqual(GRAPHIC_MIN);
    expect(report.seqStep.min, `hue ${report.seqStep.hue}`).toBeGreaterThanOrEqual(SEQ_STEP_MIN);
  });
  it("the fixed series hues keep clear of the danger red", () => {
    const t = themeTokens(css, theme);
    for (const k of ["--chart-2", "--chart-3", "--chart-4", "--chart-5"]) {
      const m = /oklch\(\s*[\d.]+\s+[\d.]+\s+([\d.]+)/.exec(t[k]!)!;
      expect(Math.abs(Number(m[1]) - 27), k).toBeGreaterThan(12);
    }
  });
});

describe("the palette is swappable", () => {
  it("documents how to add a colour theme and keeps hue-dependent tokens in a scopable block", () => {
    expect(css).toMatch(/SWAPPABLE PALETTE LAYER/);
    expect(css).toMatch(/:root,\s*\[data-brand-scope\]\s*\{/);
  });
  it("a theme block is picked up and overrides the default primitives", () => {
    const withTheme = `${css}\n:root[data-colour-theme="test"] { --prim-chart-3: oklch(0.61 0.13 100); }`;
    expect(themeNames(withTheme)).toContain("test");
    expect(themeTokens(withTheme, "test")["--chart-3"]).toBe("oklch(0.61 0.13 100)");
    expect(themeTokens(withTheme, "default")["--chart-3"]).toBe("oklch(0.61 0.13 45)");
  });
  it("a theme that breaks the rules is caught", () => {
    const bad = `${css}\n:root[data-colour-theme="bad"] { --prim-chart-2: oklch(0.85 0.1 90); --prim-chart-3: oklch(0.85 0.1 95); }`;
    const r = checkChartPalette(themeTokens(bad, "bad"), [0, 90, 180, 270]);
    expect(r.contrast.min).toBeLessThan(GRAPHIC_MIN);
    expect(r.normal.min).toBeLessThan(NORMAL_MIN);
  });
});

describe("non-colour encodings", () => {
  it("there is a distinct marker shape for each of the five series", () => {
    expect(new Set(MARKER_SHAPES).size).toBe(5);
  });
  it("seq-1 bars that carry text keep 4.5:1 for ink", () => {
    for (const h of [0, 90, 180, 270]) expect(contrastRatio(oklchToRgb(0.2, 0.02, h), oklchToRgb(0.62, 0.07, h))).toBeGreaterThanOrEqual(4.5);
  });
});
