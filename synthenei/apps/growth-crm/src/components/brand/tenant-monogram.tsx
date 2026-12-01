// The ONE tenant monogram (AUD-146): a square in the tenant's accent with its initial, or its logo when it has one.
// Without `hue` it inherits the page's brand hue (--brand-h on <html>); with `hue` it re-derives the accent for just this subtree
// through [data-brand-scope], so a list of tenants can each show their own colour without touching the page theme.
import { cn } from "@/lib/utils";
import { brandScope } from "./scope";

export interface TenantMonogramProps {
  letter: string;
  hue?: number;
  logoUrl?: string | null;
  size?: number;
  /** Corner radius in px (login cards use 6, dense lists 4). */
  radius?: number;
  className?: string;
}

export function TenantMonogram({ letter, hue, logoUrl, size = 32, radius = 6, className }: TenantMonogramProps) {
  if (logoUrl) {
    // eslint-disable-next-line @next/next/no-img-element -- tenant logo from a validated https URL, decorative (the name sits beside it)
    return <img src={logoUrl} alt="" width={size} height={size} className={cn("shrink-0 object-contain", className)} style={{ borderRadius: radius }} />;
  }
  const scope = hue === undefined ? undefined : brandScope(hue);
  return (
    <span aria-hidden data-brand-scope={scope ? "" : undefined} className={cn("inline-grid shrink-0 place-items-center bg-accent font-semibold text-accent-ink", className)}
      style={{ ...scope?.style, width: size, height: size, fontSize: Math.round(size * 0.46), borderRadius: radius }}>
      {letter}
    </span>
  );
}
