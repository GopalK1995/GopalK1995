// @vitest-environment node
// AUD-051: browsers without oklch() get an sRGB copy of every light-theme colour. This fails when tokens.css changes and the copy does not.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { oklchToRgb } from "@/components/ui/contrast";
import { DEFAULT_HUE } from "@/lib/brand/palette";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const tokens = read("src/styles/tokens.css");
const fallback = read("src/styles/tokens-fallback.css");
const light = tokens.slice(0, tokens.indexOf(':root[data-theme="dark"]'));

const declarations = (css: string) => [...css.matchAll(/(--[\w-]+)\s*:\s*([^;{}]+);/g)].map((m) => [m[1]!, m[2]!.trim()] as const);
const OKLCH = /oklch\(\s*([\d.]+)\s+([\d.]+)\s+(var\(--brand-h\)|[\d.]+)\s*(?:\/\s*([\d.]+)\s*)?\)/g;
const toSrgb = (value: string) => value.replace(OKLCH, (_m, l: string, c: string, h: string, alpha?: string) => {
  const [r, g, b] = oklchToRgb(Number(l), Number(c), h.startsWith("var") ? DEFAULT_HUE : Number(h)).map((x) => Math.round(x * 255));
  return alpha ? `rgb(${r} ${g} ${b} / ${alpha})` : `#${[r, g, b].map((x) => x!.toString(16).padStart(2, "0")).join("")}`;
});

describe("oklch fallback", () => {
  const expected = Object.fromEntries(declarations(light).filter(([, v]) => v.includes("oklch(")).map(([k, v]) => [k, toSrgb(v)]));

  it("covers every light-theme oklch token with the matching sRGB value", () => {
    expect(Object.keys(expected).length).toBeGreaterThan(40);
    expect(Object.fromEntries(declarations(fallback))).toEqual(expected);
  });
  it("applies only where oklch is missing, and is loaded after the tokens", () => {
    expect(fallback).toContain("@supports not (color: oklch(0 0 0))");
    expect(fallback.match(/oklch\(/g)).toHaveLength(1);
    const globals = read("src/app/globals.css");
    expect(globals.indexOf("tokens-fallback.css")).toBeGreaterThan(globals.indexOf("tokens.css"));
  });
});
