// Applies a tenant hue to a page. Every layout and public page that is tenant-branded renders this, and nothing else writes --brand-h.
import { brandRootCss } from "@/lib/brand/palette";

/** `extra` is a string of extra :root declarations from allow-listed constants (font stacks), never user input. */
export function BrandTheme({ hue, extra = "" }: { hue: unknown; extra?: string }) {
  return <style>{brandRootCss(hue, extra)}</style>;
}
