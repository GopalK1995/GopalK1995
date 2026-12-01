// @vitest-environment node
// AUD-182: every theme in tokens.css is validated for text, control and focus contrast over all 360 brand hues, and must declare
// color-scheme so native controls (inputs, scrollbars, pickers) follow it. A theme that fails cannot merge.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { checkTextPairs, themeColorScheme, themeNames, themeTokens } from "../palette-validator";
import { palettableHues } from "./hues";

const css = readFileSync(join(process.cwd(), "src/styles/tokens.css"), "utf8");

describe("themes are discovered", () => {
  it("light (default) and dark exist, and an unknown theme is not invented", () => {
    expect(themeNames(css)).toEqual(expect.arrayContaining(["default", "dark"]));
    expect(themeNames(css)).not.toContain("bubble");
  });
  it("both spellings of the attribute are read", () => {
    expect(themeNames(`${css}\n:root[data-colour-theme="old"] { --prim-chart-3: oklch(0.6 0.1 100); }`)).toContain("old");
  });
});

describe.each(themeNames(css))("theme %s", { timeout: 60_000 }, (theme) => {
  it("declares color-scheme for native controls (light for the default, dark for dark)", () => {
    expect(themeColorScheme(css, theme)).toBe(theme === "dark" ? "dark" : "light");
  });
  it("text roles, button label, status text and navy text reach 4.5:1; field border and focus ring 3:1 (every brand hue the app accepts)", () => {
    const r = checkTextPairs(themeTokens(css, theme), palettableHues());
    expect(r.text.min, `${r.text.pair} at hue ${r.text.hue}`).toBeGreaterThanOrEqual(4.5);
    expect(r.nonText.min, `${r.nonText.pair} at hue ${r.nonText.hue}`).toBeGreaterThanOrEqual(3);
  });
  it("redefines no tier 2 or tier 3 token (themes touch primitives and color-scheme only)", () => {
    const decls = [...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]*)\{([^}]*)\}/g)]
      .filter((m) => theme !== "default" && m[1]!.includes(`data-theme="${theme}"`))
      .flatMap((m) => [...m[2]!.matchAll(/(--[\w-]+)\s*:/g)].map((d) => d[1]!));
    expect(decls.filter((n) => !/^--(prim|elev)-/.test(n))).toEqual([]);
  });
});
