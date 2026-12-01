import Link from "next/link";
import type { ReactNode } from "react";
import { LegalFooter } from "@/components/legal/legal-page";
import { fieldBase } from "@/components/ui/field-styles";
import { cn } from "@/lib/utils";

export const authField = cn(fieldBase, "h-10 w-full px-3 text-[14px]");

/** Shared frame for the account-lifecycle screens (invite, reset, password, MFA). */
/** `back` is the already-translated "Back to sign in" label (callers have t); keeping this component synchronous lets it render in client-side tests. */
export function AuthShell({ title, lead, back, children }: { title: string; lead?: string; back: string; children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-[420px] flex-col justify-center px-4 py-10">
      <h1 className="text-[22px] font-semibold tracking-[-0.02em]">{title}</h1>
      {lead && <p className="mt-1 text-[13px] text-ink-2">{lead}</p>}
      <div className="mt-6">{children}</div>
      <p className="mt-8 border-t border-line pt-4 text-[12px] text-ink-3"><Link href="/login" className="touch-target-y font-medium text-accent hover:underline">{back}</Link></p>
      <LegalFooter className="mt-3" />
    </main>
  );
}

export function AuthAlert({ children, tone = "danger", id }: { children: ReactNode; tone?: "danger" | "info"; id?: string }) {
  return <p id={id} role={tone === "danger" ? "alert" : "status"} className={tone === "danger" ? "mb-4 rounded-sm border border-danger/25 bg-danger-soft px-3 py-2 text-[13px] text-danger" : "mb-4 rounded-sm border border-line bg-surface px-3 py-2 text-[13px] text-ink-2"}>{children}</p>;
}
