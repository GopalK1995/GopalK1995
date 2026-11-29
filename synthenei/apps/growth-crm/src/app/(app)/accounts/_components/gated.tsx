"use client";
import type { ReactElement } from "react";
import { DisabledReason } from "@/components/ui/disabled-reason";
import type { Verdict } from "./perms";

/** Disabled-with-reason wrapper for actions decided on the server (role, ownership, support session). */
export function Gated({ v, children }: { v: Verdict; children: ReactElement<Record<string, unknown>> }) {
  if (v.ok) return children;
  return <DisabledReason reason={v.reason}>{children}</DisabledReason>;
}
