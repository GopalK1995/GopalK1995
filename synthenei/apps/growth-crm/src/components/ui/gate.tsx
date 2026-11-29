"use client";
import type { ReactElement } from "react";
import { DisabledReason } from "./disabled-reason";
import { useSession } from "@/components/shell/providers";
import { ROLE_LABEL, can as canDo, type Action } from "@/lib/auth/roles";

/** Disables an action the current role may not perform and explains why (tooltip, aria-describedby, and visible text with `visibleReason`). */
/** Role lacks the action -> hidden (spec 10.3), unless `showDisabled` (then disabled + reason).
 *  Role allows it but a support session blocks it -> visible, disabled, "Not available in a support session". */
export function Gate({ can, children, reason, showDisabled = false, visibleReason = false }: { can: Action; children: ReactElement<Record<string, unknown>>; reason?: string; showDisabled?: boolean; visibleReason?: boolean }) {
  const { role, support } = useSession();
  if (canDo(can, { role, support })) return children;
  const roleOk = canDo(can, { role, support: null });
  if (!roleOk && !showDisabled) return null;
  const why = roleOk && support ? "Not available in a support session" : null;
  return (
    <DisabledReason visible={visibleReason} className="block max-w-56 text-12 leading-4 text-ink-3" reason={why ?? reason ?? `Your role (${ROLE_LABEL[role]}) cannot do this.`}>{children}</DisabledReason>
  );
}
