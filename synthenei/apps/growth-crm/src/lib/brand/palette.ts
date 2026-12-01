// THE one place that knows how a tenant brand hue becomes colours (AUD-146, AUD-178 owner decision "auto-adjust + warn").
// Pure and dependency-free of React and next/server-only, so server actions, server pages, client previews and tests all use it.
//
//   brand hue (0-359)  --resolveBrandHue-->  safe hue  --BRAND_FORMULA-->  oklch accent family  --tokens.css-->  Tailwind utilities
//
// The numbers in BRAND_FORMULA are mirrored by the --prim-* brand primitives in src/styles/tokens.css. They cannot be one
// declaration (CSS needs them at paint time, TS needs them on the server), so src/lib/brand/__tests__/palette.test.ts fails
// when the two drift. Nothing else in the repo may write an `oklch(0.52 0.15 ...)` string: use accentCss() / hueOf().
import { contrastRatio, oklchToRgb, type Rgb } from "@/components/ui/contrast";

export const DEFAULT_HUE = 245;

/** [lightness, chroma] of every colour that is derived from the brand hue. Hue is the only input. */
export const BRAND_FORMULA = {
  accent: [0.52, 0.15],
  accentInk: [0.99, 0.005],
  accentOnNavy: [0.74, 0.13],
  ring: [0.6, 0.15],
  navy900: [0.22, 0.045],
  navyInk: [0.96, 0.01],
} as const;
/** The warm paper surface every tenant shares (hue 90, not themed). Mirrors --prim-surface. */
export const SURFACE: readonly [number, number, number] = [0.995, 0.002, 90];

/** Hues of the status colours (tokens.css --prim-danger/-warn/-success/-info). A brand accent this close to one reads as that status. */
export const SEMANTIC_HUES = { danger: 27, warn: 70, success: 155, info: 220 } as const;
/** Half-width in degrees of the exclusion band around each status hue. */
export const SEMANTIC_BAND = 12;

const mod360 = (h: number) => ((h % 360) + 360) % 360;
/** Integer hue in 0-359; anything that is not a finite number becomes the platform default. */
export function normaliseHue(h: unknown, fallback = DEFAULT_HUE): number {
  const n = typeof h === "number" ? h : typeof h === "string" && h.trim() !== "" ? Number(h) : NaN;
  return Number.isFinite(n) ? mod360(Math.round(n)) : fallback;
}

const rgbOf = ([l, c]: readonly [number, number], h: number): Rgb => oklchToRgb(l, c, h);

/** The persisted form of a brand colour (tenants.brand_primary). One formula, one writer. */
export const accentCss = (hue: number): string => `oklch(${BRAND_FORMULA.accent[0]} ${BRAND_FORMULA.accent[1]} ${normaliseHue(hue)})`;

const HEX = /^#[0-9a-f]{6}$/i;
/**
 * Tolerant reader for whatever is stored as a brand colour: our own oklch() string, a legacy #rrggbb, or a bare number.
 * Anything else gives the fallback. (Older rows hold hex; newer rows hold accentCss(); both keep working.)
 */
export function hueOf(stored: unknown, fallback = DEFAULT_HUE): number {
  if (typeof stored === "number") return normaliseHue(stored, fallback);
  if (typeof stored !== "string") return fallback;
  const o = /^\s*oklch\(\s*[\d.]+%?\s+[\d.]+\s+(-?[\d.]+)(?:deg)?\s*(?:\/[^)]*)?\)\s*$/i.exec(stored);
  if (o) return normaliseHue(Number(o[1]), fallback);
  if (!HEX.test(stored)) return fallback;
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(stored.slice(i, i + 2), 16) / 255) as [number, number, number];
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  if (d === 0) return fallback;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return normaliseHue(h * 60);
}

export interface BrandContrastCheck { key: string; label: string; value: number; min: number }
/** Text/graphic contrast of the colours a hue produces, on the backgrounds they really sit on. Clipped to sRGB, as the app is. */
export function brandContrastChecks(hue: number): BrandContrastCheck[] {
  const h = normaliseHue(hue);
  const accent = rgbOf(BRAND_FORMULA.accent, h), surface = oklchToRgb(...SURFACE), navy = rgbOf(BRAND_FORMULA.navy900, h);
  return [
    { key: "button", label: "Button text on accent", value: contrastRatio(rgbOf(BRAND_FORMULA.accentInk, h), accent), min: 4.5 },
    { key: "link", label: "Accent text on page", value: contrastRatio(accent, surface), min: 4.5 },
    { key: "nav", label: "Sidebar text on navy", value: contrastRatio(rgbOf(BRAND_FORMULA.navyInk, h), navy), min: 4.5 },
    { key: "navAccent", label: "Accent text on navy", value: contrastRatio(rgbOf(BRAND_FORMULA.accentOnNavy, h), navy), min: 4.5 },
    { key: "ring", label: "Focus ring on page", value: contrastRatio(rgbOf(BRAND_FORMULA.ring, h), surface), min: 3 },
  ];
}
export const passesContrast = (hue: number): boolean => brandContrastChecks(hue).every((c) => c.value >= c.min);

/** Which status colour a hue collides with, or null. */
export function semanticCollision(hue: number): keyof typeof SEMANTIC_HUES | null {
  const h = normaliseHue(hue);
  for (const [name, sh] of Object.entries(SEMANTIC_HUES)) {
    const d = Math.abs(((h - sh + 540) % 360) - 180);
    if (d < SEMANTIC_BAND) return name as keyof typeof SEMANTIC_HUES;
  }
  return null;
}

export interface ResolvedHue {
  /** The hue to store and render. */
  hue: number;
  /** The hue that was asked for. */
  requested: number;
  adjusted: boolean;
  /** Plain-language warning to show the owner when the hue was moved; null when it was kept. */
  warning: string | null;
}
/**
 * Owner decision (AUD-178, 1 Dec): a tenant hue that collides with a status colour, or is unreadable, is AUTO-ADJUSTED to the
 * nearest readable hue (never refused) and the owner is told. Search outward from the request, +d before -d, so the result is
 * deterministic and as close to what they picked as the rules allow.
 */
export function resolveBrandHue(requested: unknown): ResolvedHue {
  const want = normaliseHue(requested);
  const collides = semanticCollision(want), readable = passesContrast(want);
  if (!collides && readable) return { hue: want, requested: want, adjusted: false, warning: null };
  for (let d = 1; d <= 180; d++) {
    for (const h of [mod360(want + d), mod360(want - d)]) {
      if (!semanticCollision(h) && passesContrast(h)) {
        const why = collides ? `it is too close to the ${collides} colour used for status messages` : "text on it would be hard to read";
        return { hue: h, requested: want, adjusted: true, warning: `Hue ${want} was changed to ${h}: ${why}.` };
      }
    }
  }
  return { hue: DEFAULT_HUE, requested: want, adjusted: true, warning: `Hue ${want} was changed to ${DEFAULT_HUE} (the platform default): no nearby hue is readable.` };
}

/** The <style> body that applies a tenant hue to a page (server render). The one injection format, used by every layout. A stored hue that is unsafe is resolved here too. */
export const brandRootCss = (hue: unknown, extra = ""): string => `:root{--brand-h:${resolveBrandHue(hue).hue};${extra}}`;
/** Apply a hue to the live document (client shell and previews). Passing null restores the stylesheet value. */
export function applyBrandHue(hue: number | null, el: HTMLElement = document.documentElement): void {
  if (hue === null) el.style.removeProperty("--brand-h"); else el.style.setProperty("--brand-h", String(resolveBrandHue(hue).hue));
}

