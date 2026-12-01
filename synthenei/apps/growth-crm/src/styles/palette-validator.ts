// Chart palette validator (AUD-147). Pure functions over the colour tokens in tokens.css; run by src/styles/__tests__/chart-palette.test.ts in CI.
//
// What "valid" means for the categorical chart colours (--chart-1..5, --chart-other) at EVERY brand hue 0-359:
//   1. each colour is at least 3:1 against the page and card background (WCAG 1.4.11 non-text contrast);
//   2. every pair is still told apart by a colour-blind viewer: OKLab distance (x100) under protanopia, deuteranopia and tritanopia
//      simulation (Machado et al. 2009, severity 1.0) stays above CVD_MIN, and above NORMAL_MIN for normal vision;
//   3. the sequential ramp is monotone in lightness and each step is at least 3:1 against the background.
// Colour alone is never the only cue: charts also carry direct labels, legends with shapes, dashes or markers (see components/charts/kit.tsx).
// The thresholds are what this palette honestly achieves over all 360 hues, not an aspiration; raising them is a palette change.
import { contrastRatio, oklchToRgb, parseOklch, readTokens, type Rgb } from "@/components/ui/contrast";

export type Cvd = "normal" | "protan" | "deutan" | "tritan";
export const CVD_KINDS: readonly Cvd[] = ["normal", "protan", "deutan", "tritan"];
// Machado, Oliveira & Fernandes 2009, severity 1.0, applied in linear sRGB.
const CVD_MATRIX: Record<Exclude<Cvd, "normal">, number[][]> = {
  protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  tritan: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
};
const lin = (x: number) => (x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4));
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** OKLab of a gamma-encoded sRGB colour as seen with the given vision type. */
export function oklabSeen(rgb: Rgb, kind: Cvd): [number, number, number] {
  const v = rgb.map(lin) as Rgb;
  const [r, g, b] = kind === "normal" ? v : (CVD_MATRIX[kind].map((row) => clamp01(row[0]! * v[0] + row[1]! * v[1] + row[2]! * v[2])) as Rgb);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
/** Perceptual distance x100 between two colours under a vision type. About 2 is a just-noticeable difference. */
export function deltaE(a: Rgb, b: Rgb, kind: Cvd): number {
  const x = oklabSeen(a, kind), y = oklabSeen(b, kind);
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) * 100;
}

export interface Separation { min: number; pair: [number, number]; kind: Cvd }
/** Smallest pairwise distance in a palette over the given vision types (normal vision and the three CVD types by default). */
export function minSeparation(colors: Rgb[], kinds: readonly Cvd[] = CVD_KINDS): Separation {
  let best: Separation = { min: Infinity, pair: [0, 0], kind: "normal" };
  for (const kind of kinds) for (let i = 0; i < colors.length; i++) for (let j = i + 1; j < colors.length; j++) {
    const d = deltaE(colors[i]!, colors[j]!, kind);
    if (d < best.min) best = { min: d, pair: [i, j], kind };
  }
  return best;
}

export const CHART_SERIES = ["--chart-1", "--chart-2", "--chart-3", "--chart-4", "--chart-5"] as const;
export const SEQ_STEPS = ["--seq-1", "--seq-2", "--seq-3", "--seq-4", "--seq-5"] as const;
export const GRAPHIC_MIN = 3;
/** Normal-vision floor and colour-blind floor for any two categorical colours, over all 360 hues. */
export const NORMAL_MIN = 8;
export const CVD_MIN = 5;
/** Slots 1-5 keep a fixed order, so the sequential ramp must keep a lightness step of at least this (OKLab L x100) between neighbours. */
export const SEQ_STEP_MIN = 5;

export interface PaletteReport {
  /** Worst graphic contrast (colour vs the lighter of page/card) and where it happened. */
  contrast: { min: number; token: string; hue: number };
  /** Worst separation among the five series plus "other". */
  separation: Separation & { hue: number };
  /** Worst normal-vision separation, and worst CVD separation, reported apart because they carry different floors. */
  normal: Separation & { hue: number };
  cvd: Separation & { hue: number };
  seqContrast: { min: number; token: string; hue: number };
  seqStep: { min: number; hue: number };
}

/** Evaluate a token set (readTokens(css), optionally overridden by a second theme) at the given brand hues. */
export function checkChartPalette(tokens: Record<string, string>, hues: readonly number[], opts: { background?: string[] } = {}): PaletteReport {
  const bgNames = opts.background ?? ["--paper", "--paper-2", "--surface"];
  const at = (name: string, hue: number): Rgb => {
    const { l, c, h } = parseOklch(tokens[name]!, hue);
    return oklchToRgb(l, c, h);
  };
  const names = [...CHART_SERIES, "--chart-other"];
  const graphics = [...names, "--chart-muted"];
  const rep: PaletteReport = {
    contrast: { min: Infinity, token: "", hue: 0 },
    separation: { min: Infinity, pair: [0, 0], kind: "normal", hue: 0 },
    normal: { min: Infinity, pair: [0, 0], kind: "normal", hue: 0 },
    cvd: { min: Infinity, pair: [0, 0], kind: "deutan", hue: 0 },
    seqContrast: { min: Infinity, token: "", hue: 0 },
    seqStep: { min: Infinity, hue: 0 },
  };
  for (const hue of hues) {
    const bgs = bgNames.map((n) => at(n, hue));
    const cols = names.map((n) => at(n, hue));
    graphics.forEach((g) => { const c = at(g, hue); for (const bg of bgs) { const r = contrastRatio(c, bg); if (r < rep.contrast.min) rep.contrast = { min: r, token: g, hue }; } });
    const n = minSeparation(cols, ["normal"]), v = minSeparation(cols, ["protan", "deutan", "tritan"]);
    if (n.min < rep.normal.min) rep.normal = { ...n, hue };
    if (v.min < rep.cvd.min) rep.cvd = { ...v, hue };
    if (Math.min(n.min, v.min) < rep.separation.min) rep.separation = { ...(n.min <= v.min ? n : v), hue };
    const seq = SEQ_STEPS.map((s) => at(s, hue));
    seq.forEach((c, i) => { for (const bg of bgs) { const r = contrastRatio(c, bg); if (r < rep.seqContrast.min) rep.seqContrast = { min: r, token: SEQ_STEPS[i]!, hue }; } });
    for (let i = 1; i < SEQ_STEPS.length; i++) {
      const dl = (oklabSeen(seq[i - 1]!, "normal")[0] - oklabSeen(seq[i]!, "normal")[0]) * 100;
      if (dl < rep.seqStep.min) rep.seqStep = { min: dl, hue };
    }
  }
  return rep;
}

const stripComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");
/** The colour themes declared in tokens.css as `:root[data-colour-theme="name"] { ... }` blocks (the default palette is "default"). */
export function themeNames(css: string): string[] {
  return ["default", ...new Set([...stripComments(css).matchAll(/data-colour-theme="([\w-]+)"/g)].map((m) => m[1]!))];
}
/** Token map for one theme: its override blocks first (first definition wins in readTokens), then the default palette. */
export function themeTokens(css: string, theme: string): Record<string, string> {
  const plain = stripComments(css);
  if (theme === "default") return readTokens(plain);
  const own = [...plain.matchAll(/([^{}]*)\{([^}]*)\}/g)].filter((m) => m[1]!.includes(`data-colour-theme="${theme}"`)).map((m) => m[2]).join(String.fromCharCode(10));
  return readTokens(own + String.fromCharCode(10) + plain);
}
