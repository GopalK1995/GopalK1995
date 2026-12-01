// @vitest-environment node
// Guard for AUD-149 (12 px type floor) and AUD-156 (target sizes). Fails when a sub-12px text size or an
// undersized shared control is added back.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(__dirname, "..", "..");
const read = (p: string) => readFileSync(p, "utf8");
const walk = (dir: string, out: string[] = []): string[] => {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) { if (n !== "node_modules" && n !== "__tests__") walk(p, out); }
    else if (/\.(tsx?|css)$/.test(n) && !/\.test\.tsx?$/.test(n)) out.push(p);
  }
  return out;
};
const files = walk(SRC);
const offenders = (re: RegExp) => files.flatMap((f) => (read(f).match(re) ?? []).map((m) => `${relative(SRC, f)}: ${m}`));

describe("12 px type floor (AUD-149)", () => {
  it("no arbitrary text size below 12px", () => {
    expect(offenders(/text-\[(?:[0-9]|1[01])(?:\.\d+)?px\]/g)).toEqual([]);
  });
  it("no chart/SVG fontSize below 12", () => {
    expect(offenders(/fontSize[:=] *\{?(?:[0-9]|1[01])(?:\.\d+)?\b/g)).toEqual([]);
  });
  it("no CSS font-size below 12px", () => {
    expect(offenders(/font-size: *(?:[0-9]|1[01])(?:\.\d+)?px/g)).toEqual([]);
  });
});

describe("target sizes (AUD-156)", () => {
  const tokens = read(join(SRC, "styles", "tokens.css"));
  const css = read(join(SRC, "app", "globals.css"));
  it("defines 24px minimum and 44px touch tokens", () => {
    expect(tokens).toMatch(/--target-24:\s*24px/);
    expect(tokens).toMatch(/--target-44:\s*44px/);
    expect(tokens).toMatch(/--target-min:/);
    expect(tokens).toMatch(/--target-touch:/);
  });
  it("global rules enforce the minimum for native inputs and the touch size for coarse pointers", () => {
    expect(css).toMatch(/input\[type="checkbox"\][^{]*\{[^}]*var\(--target-min\)/);
    expect(css).toMatch(/pointer: coarse[\s\S]*var\(--target-touch\)/);
  });
  it("Button, Switch, Checkbox and Radio meet 24px (44px coarse)", () => {
    const button = read(join(SRC, "components", "ui", "button.tsx"));
    expect(button).toMatch(/pointer-coarse:min-h-\(--target-touch\)/);
    const controls = read(join(SRC, "components", "ui", "controls.tsx"));
    expect(controls).toMatch(/h-6 w-11/);
    expect(controls.match(/size-6 pointer-coarse:size-11/g)?.length).toBe(2);
    expect(controls).not.toMatch(/"[^"]*\bgrid size-4 shrink-0/);
  });
  it("native checkbox/radio inputs never shrink below 24px", () => {
    expect(offenders(/<input[^>]*type="(?:checkbox|radio)"[^>]*className="[^"]*\b(?:size-(?:[1-5]|3\.5)|h-[1-5]|w-[1-5])\b/g)).toEqual([]);
  });
});
