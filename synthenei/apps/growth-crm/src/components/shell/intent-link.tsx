"use client";
// Navigation links that prefetch on intent, not on sight. Every app route is dynamic, so the default prefetch ran one
// server invocation per visible link on every page view (about 12 for the sidebar, 11 more in Settings).
import Link, { useLinkStatus } from "next/link";
import { useState, type ComponentProps, type ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/utils";

type Props = Omit<ComponentProps<typeof Link>, "prefetch"> & { /** false: never prefetch (permission-gated pages). */ allowPrefetch?: boolean };

export function IntentLink({ allowPrefetch = true, onPointerEnter, onFocus, onTouchStart, ...props }: Props) {
  const [intent, setIntent] = useState(false);
  return (
    <Link {...props} prefetch={intent && allowPrefetch ? null : false}
      onPointerEnter={(e) => { setIntent(true); onPointerEnter?.(e); }}
      onFocus={(e) => { setIntent(true); onFocus?.(e); }}
      onTouchStart={(e) => { setIntent(true); onTouchStart?.(e); }} />
  );
}

/** Inside a Link: shows a spinner in place of `children` while that link's page is loading. */
export function LinkPending({ children, className }: { children?: ReactNode; className?: string }) {
  const { pending } = useLinkStatus();
  return pending ? <LoaderCircle className={cn("relative size-4 shrink-0 animate-spin", className)} aria-hidden data-testid="link-pending" /> : <>{children}</>;
}
