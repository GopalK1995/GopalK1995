"use client";
// Home's primary action. Framer Motion (motion) hover lift and press, instant under reduced motion.
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRight } from "@phosphor-icons/react";

export function NextCta({ href, label }: { href: string; label: string }) {
  const still = !!useReducedMotion();
  return (
    <motion.div whileHover={still ? undefined : { y: -2 }} whileTap={still ? undefined : { scale: 0.97 }} transition={{ type: "spring", stiffness: 500, damping: 30 }}>
      <Link href={href} className="inline-flex h-12 items-center gap-2 rounded-[14px] bg-[#ffd60a] px-6 text-[15px] font-semibold text-[#111] shadow-[0_8px_24px_-12px_#b89500]">
        {label}<ArrowRight className="size-4" weight="bold" aria-hidden />
      </Link>
    </motion.div>
  );
}
