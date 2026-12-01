import { resolveBrandHue } from "@/lib/brand/palette";

/** Every brand hue the app can actually render: what resolveBrandHue() returns for each requested hue 0-359. */
export const palettableHues = (): number[] => [...new Set(Array.from({ length: 360 }, (_, h) => resolveBrandHue(h).hue))].sort((a, b) => a - b);
