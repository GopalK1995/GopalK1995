// @vitest-environment node
// AUD-182: a theme can only change a surface that reads a token. This fails when UI code under src/app or src/components uses a raw colour
// (hex, rgb(), hsl(), oklch(), a CSS colour name, a Tailwind palette class such as bg-white or text-gray-500, or an arbitrary bg-[#fff])
// instead of a token utility (bg-surface, text-ink, border-line ...). Colours are defined once, in src/styles/tokens.css.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(__dirname, "..", "..");
const ROOTS = ["app", "components"].map((d) => join(SRC, d));
const TOKENS = join("styles", "tokens.css");

/** file (relative to src, forward slashes) -> a substring the offending line must contain, with the reason. Keep this list short. */
const ALLOWED: Record<string, { line: string; why: string }> = {
  "app/(app)/settings/_components/branding-tab.tsx": { line: "oklch(", why: "hue picker swatches preview the formula output for an arbitrary hue; they are the brand preview, not a themed surface" },
  "app/admin/_components/support-form.tsx": { line: "Ticket #", why: "placeholder text, not a colour" },
};

const walk = (dir: string, out: string[] = []): string[] => {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) { if (n !== "node_modules" && n !== "__tests__") walk(p, out); }
    else if (/\.(tsx?|css)$/.test(n) && !/\.test\.tsx?$/.test(n)) out.push(p);
  }
  return out;
};

const PALETTE = "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";
const UTIL = "bg|text|border|ring|ring-offset|fill|stroke|from|to|via|divide|outline|decoration|accent|caret|shadow|placeholder";
export const RAW_COLOUR = new RegExp([
  String.raw`#[0-9a-fA-F]{3,8}\b`,
  String.raw`\b(?:rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch)\(`,
  String.raw`(?<![\w-])(?:${UTIL})-(?:white|black|${PALETTE})(?:-\d{2,3})?(?![\w-])`,
  String.raw`(?<![\w-])(?:${UTIL})-\[(?:#|rgb|hsl|oklch|color-mix)`,
  String.raw`(?:color|background|backgroundColor|fill|stroke|borderColor)\s*[:=]\s*["'](?:white|black|red|green|blue|gray|grey|orange|yellow|purple|pink)["']`,
].join("|"));

const offenders = (files: string[]) => files.flatMap((f) => {
  const rel = relative(SRC, f).split(sep).join("/");
  const allow = ALLOWED[rel];
  return readFileSync(f, "utf8").split("\n").flatMap((text, i) => (!/^\s*(\/\/|\/?\*)/.test(text) && RAW_COLOUR.test(text) && !(allow && text.includes(allow.line)) ? [`${rel}:${i + 1}: ${text.trim().slice(0, 100)}`] : []));
});

describe("no raw colours in UI code", () => {
  const files = ROOTS.flatMap((r) => walk(r)).filter((f) => !f.endsWith(TOKENS));
  it("scans the app and component trees", () => expect(files.length).toBeGreaterThan(100));
  it("uses tokens, never raw colour values", () => expect(offenders(files)).toEqual([]));
  it("every allowance still matches a line (no stale entries)", () => {
    for (const [rel, a] of Object.entries(ALLOWED)) expect(readFileSync(join(SRC, rel), "utf8"), rel).toContain(a.line);
  });
  it("the detector catches the usual offenders and ignores token utilities", () => {
    for (const bad of ['className="bg-white"', 'className="text-gray-500"', 'className="border-red-600"', 'className="bg-[#fff]"', "style={{ color: '#333' }}", 'fill="red"', "color: rgb(0 0 0)"]) expect(RAW_COLOUR.test(bad), bad).toBe(true);
    for (const ok of ['className="bg-surface text-ink border-line"', 'className="text-accent ring-ring"', 'className="bg-accent-soft text-danger"', 'fill="currentColor"', "color: var(--ink)"]) expect(RAW_COLOUR.test(ok), ok).toBe(false);
  });
});
