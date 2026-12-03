"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/form";
import { toastResult } from "@/components/ui/toast";
import { useSession } from "./providers";
import { createMyWorkspace } from "./workspace-actions";

/** Switcher "Create workspace": a real workspace in the current organisation, then switch into it. Demo sessions only say so. */
export function NewWorkspaceDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const s = useSession();
  const t = useTranslations("shell.workspaceSwitcher");
  const router = useRouter();
  const [name, setName] = useState("");
  const [region, setRegion] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const close = (o: boolean) => { setErr(null); onOpenChange(o); };
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent title={t("newTitle", { tenant: s.tenant.name })} description={t("newDesc")}>
        <form className="flex flex-col gap-4" onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const r = await createMyWorkspace({ name, region });
            if (!r.ok) return setErr([r.message, r.sub].filter(Boolean).join(" "));
            setName(""); setRegion(""); close(false); toastResult(r);
            if (r.data?.path) { router.push(r.data.path); router.refresh(); }
          });
        }}>
          <label className="flex flex-col gap-1 text-12 font-medium text-ink-2">{t("name")}
            <Input required minLength={2} maxLength={60} value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
          </label>
          <label className="flex flex-col gap-1 text-12 font-medium text-ink-2">{t("region")}
            <Input maxLength={60} value={region} onChange={(e) => setRegion(e.target.value)} autoComplete="off" />
          </label>
          {err && <Callout tone="danger" role="alert">{err}</Callout>}
          <div className="flex justify-end gap-2"><DialogClose asChild><Button type="button">{t("cancel")}</Button></DialogClose><Button type="submit" variant="primary" disabled={pending}>{pending ? t("creating") : t("submit")}</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
