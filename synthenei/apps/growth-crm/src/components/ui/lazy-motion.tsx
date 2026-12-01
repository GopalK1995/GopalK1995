"use client";
// AUD-106: components use the small `m` element; the animation engine (about 40 KB gzip) is fetched in its own chunk after
// first paint instead of sitting in the initial bundle. Until it arrives, elements render in their final state.
import { LazyMotion } from "motion/react";
import type { ReactNode } from "react";

const loadFeatures = () => import("./motion-features").then((m) => m.default);

export function MotionFeatures({ children }: { children: ReactNode }) {
  return <LazyMotion features={loadFeatures}>{children}</LazyMotion>;
}
