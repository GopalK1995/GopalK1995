import type { CSSProperties } from "react";
import { resolveBrandHue } from "@/lib/brand/palette";

/** Props that re-derive the whole brand accent family for one subtree (see [data-brand-scope] in styles/tokens.css). Previews and per-tenant marks use this; nothing restates colours. */
export const brandScope = (hue: number): { "data-brand-scope": ""; style: CSSProperties } => ({
  "data-brand-scope": "",
  style: { "--brand-h": resolveBrandHue(hue).hue } as CSSProperties,
});
