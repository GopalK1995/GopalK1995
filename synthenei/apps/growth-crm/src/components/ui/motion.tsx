"use client";
// Motion rules (plan 3.3): 150-200 ms, ease-out, only for changes the user caused or must notice
// (drawer/dialog open, a card moving between stages, a presence face joining, a toast, a row settling).
// No entrance animations on page load, no cascades, no count-ups. Everything is an instant swap under reduced motion.
import { useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export const EASE = [0.2, 0, 0, 1] as const;
export const DURATION = { fast: 0.15, base: 0.2 } as const;

/** Reduced-motion aware transition helper. `instant` is true when the user prefers reduced motion. */
export function useSafeMotion() {
  const instant = !!useReducedMotion();
  return {
    instant,
    /** Transition for a user-caused change; zero duration when reduced motion is on. */
    transition: (d: keyof typeof DURATION = "base") => ({ duration: instant ? 0 : DURATION[d], ease: EASE }),
  };
}

// Legacy exports, kept so existing imports keep working. They no longer animate on load.
export function Stagger({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("stagger", className)}>{children}</div>;
}
export function StaggerItem({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("min-w-0", className)}>{children}</div>;
}
