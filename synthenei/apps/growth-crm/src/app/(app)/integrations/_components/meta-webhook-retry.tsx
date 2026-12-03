"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { toastResult } from "@/components/ui/toast";
import { retryMetaWebhook } from "../../analytics/social/actions";

export function MetaWebhookRetry({ connectionId, label }: { connectionId: string; label: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button size="sm" disabled={pending} onClick={() => start(async () => { const r = await retryMetaWebhook(connectionId); toastResult({ ok: r.ok, message: r.message, sub: r.sub }); router.refresh(); })}>{label}</Button>
  );
}
