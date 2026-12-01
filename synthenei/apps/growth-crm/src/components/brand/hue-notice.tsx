import { Info } from "lucide-react";
import { resolveBrandHue } from "@/lib/brand/palette";

/** Shown under a hue picker when the chosen hue will be adjusted on save (collides with a status colour or is unreadable). Renders nothing otherwise. */
export function HueNotice({ hue, className }: { hue: number; className?: string }) {
  const r = resolveBrandHue(hue);
  if (!r.adjusted) return null;
  return (
    <p role="status" className={className ?? "mt-2 flex items-start gap-1.5 text-[12px] text-warn-ink"}>
      <Info className="mt-px size-3.5 shrink-0" aria-hidden />
      <span>{r.warning} Preview and Save use {r.hue}.</span>
    </p>
  );
}
