"use client";
// Shown when a write returns 409: someone else changed the record. Nothing was saved; reload fetches the latest version.
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";

export function ConflictBanner({ title, body, reload, onReload }: { title: string; body: string; reload: string; onReload?: () => void }) {
  const router = useRouter();
  return (
    <Callout tone="warn" role="alert" data-cy="conflict-banner" title={title}
      action={<Button size="sm" onClick={() => { onReload?.(); router.refresh(); }}>{reload}</Button>}>{body}</Callout>
  );
}
