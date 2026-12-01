// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DEFAULT_THEME, THEMES, THEME_COLOR, isTheme, resolveTheme, themeAttr } from "../theme";
import { themeNames, themeTokens } from "@/styles/palette-validator";

const css = readFileSync(join(process.cwd(), "src/styles/tokens.css"), "utf8");

describe("theme preference", () => {
  it("is light by default and while the switch is off, whatever the cookie says", () => {
    expect(DEFAULT_THEME).toBe("light");
    expect(resolveTheme("dark", "dark", false)).toBe("light");
    expect(resolveTheme(undefined, undefined, true)).toBe("light");
  });
  it("cookie beats profile, profile beats default, junk is ignored (switch on)", () => {
    expect(resolveTheme("dark", "light", true)).toBe("dark");
    expect(resolveTheme(null, "dark", true)).toBe("dark");
    expect(resolveTheme("neon", "dark", true)).toBe("dark");
    expect(resolveTheme("neon", "plaid", true)).toBe("light");
    expect(isTheme("dark")).toBe(true);
    expect(isTheme("DARK")).toBe(false);
  });
  it("renders no attribute for the default and the name for others", () => {
    expect(themeAttr("light")).toBeUndefined();
    expect(themeAttr("dark")).toBe("dark");
  });
  it("every selectable theme has a token set (light = the default block) and a browser colour", () => {
    const declared = themeNames(css);
    for (const t of THEMES) expect(declared, t).toContain(t === "light" ? "default" : t);
    for (const t of THEMES) expect(THEME_COLOR[t]).toMatch(/^#[0-9a-f]{6}$/);
  });
  it("the dark set re-declares every surface, line, text, status and chart primitive of light (a toggle changes every surface)", () => {
    const light = themeTokens(css, "default"), dark = themeTokens(css, "dark");
    const inherited = new Set(["--prim-success-on-navy", "--prim-warn-on-navy", "--prim-danger-on-navy", "--prim-navy-ink", "--prim-navy-ink-2", "--prim-navy-ink-3", "--prim-accent-on-navy"]);
    const own = css.replace(/\/\*[\s\S]*?\*\//g, "").split(':root[data-theme="dark"]').slice(1).join("");
    const unchanged = Object.keys(light).filter((k) => /^--prim-/.test(k) && !/^--prim-state-/.test(k) && !inherited.has(k) && !new RegExp(`${k}\s*:`).test(own));
    expect(unchanged).toEqual([]);
    expect(dark["--paper"]).not.toBe(light["--paper"]);
  });
});
