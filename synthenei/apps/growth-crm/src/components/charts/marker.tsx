// Non-colour cue for categorical series (AUD-147, WCAG 1.4.1): every series gets a fixed shape as well as a colour, so a legend or a
// mark can be told apart in greyscale and by colour-blind viewers. Same order as SERIES in kit.tsx.
import { cn } from "@/lib/utils";

export const MARKER_SHAPES = ["circle", "square", "diamond", "triangle", "plus"] as const;
export type MarkerShape = (typeof MARKER_SHAPES)[number];

/** Path for a shape centred on (0,0) inside a box of the given size. */
export function markerPath(shape: MarkerShape, size: number): string {
  const r = size / 2;
  switch (shape) {
    case "circle": return `M ${-r} 0 a ${r} ${r} 0 1 0 ${size} 0 a ${r} ${r} 0 1 0 ${-size} 0 Z`;
    case "square": return `M ${-r} ${-r} h ${size} v ${size} h ${-size} Z`;
    case "diamond": return `M 0 ${-r} L ${r} 0 L 0 ${r} L ${-r} 0 Z`;
    case "triangle": return `M 0 ${-r} L ${r} ${r * 0.8} L ${-r} ${r * 0.8} Z`;
    case "plus": { const t = size / 3.2; return `M ${-t / 2} ${-r} h ${t} v ${r - t / 2} h ${r - t / 2} v ${t} h ${-(r - t / 2)} v ${r - t / 2} h ${-t} v ${-(r - t / 2)} h ${-(r - t / 2)} v ${-t} h ${r - t / 2} Z`; }
  }
}

/** Inline marker for legends and table cells. Decorative: the label beside it carries the meaning. */
export function Marker({ shape, color, size = 10, className }: { shape: MarkerShape; color: string; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox={`${-size / 2} ${-size / 2} ${size} ${size}`} aria-hidden className={cn("inline-block shrink-0", className)}>
      <path d={markerPath(shape, size - 1)} fill={color} />
    </svg>
  );
}
