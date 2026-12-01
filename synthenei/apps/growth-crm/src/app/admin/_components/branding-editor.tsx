"use client";
// Tenant branding editor + live preview. Same preview markup as /settings (agreed with SYSTEM):
// mini shell, navy sidebar 30%, monogram, three nav rows, primary button and a 4-bar chart.
// The preview re-declares the derived tokens on its wrapper, because --accent etc. are computed on :root.
import { useId, useState, useTransition } from "react";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toastResult } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { saveBranding } from "./actions";
import { fieldCls } from "./action-dialog";
import { Input } from "@/components/ui/form";
import { brandContrastChecks } from "@/lib/brand/palette";
import { brandScope } from "@/components/brand/scope";
import { HueNotice } from "@/components/brand/hue-notice";
import { TenantMonogram } from "@/components/brand/tenant-monogram";

export function BrandingEditor({ tenantId, initial }: { tenantId: string; initial: { name: string; product: string; hue: number; monogram: string } }) {
  const [name, setName] = useState(initial.name);
  const [product, setProduct] = useState(initial.product);
  const [hue, setHue] = useState(initial.hue);
  const [pending, start] = useTransition();
  const id = useId();
  const checks = brandContrastChecks(hue);
  const dirty = name !== initial.name || product !== initial.product || hue !== initial.hue;
  const save = () => start(async () => {
    const fd = new FormData(); fd.set("tenant", tenantId); fd.set("brand", name); fd.set("product", product); fd.set("hue", String(hue));
    const r = await saveBranding(fd); toastResult(r);
  });
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <div className="space-y-3">
        <div><label htmlFor={`${id}-n`} className="mb-1 block text-[12px] font-medium text-ink-2">Brand name</label><Input id={`${id}-n`} value={name} onChange={(e) => setName(e.target.value)} className={fieldCls} /></div>
        <div><label htmlFor={`${id}-p`} className="mb-1 block text-[12px] font-medium text-ink-2">Product name</label><Input id={`${id}-p`} value={product} onChange={(e) => setProduct(e.target.value)} className={fieldCls} /></div>
        <div>
          <div className="mb-1 flex items-center justify-between"><label htmlFor={`${id}-h`} className="text-[12px] font-medium text-ink-2">Primary hue</label><output htmlFor={`${id}-h`} className="font-mono text-[12px] text-ink num">{hue}</output></div>
          <input id={`${id}-h`} type="range" min={0} max={359} step={1} value={hue} onChange={(e) => setHue(Number(e.target.value))} className="h-10 w-full accent-[var(--accent)]" {...brandScope(hue)} />
        </div>
        <HueNotice hue={hue} className="flex items-start gap-1.5 text-[12px] text-warn-ink" />
        <ul className="space-y-1 text-[12px]" aria-label="Contrast checks">
          {checks.map((c) => (
            <li key={c.key} className={cn("flex items-center gap-1.5", c.value >= c.min ? "text-ink-2" : "text-danger")}>
              {c.value >= c.min ? <Check className="size-3.5 text-success" aria-hidden /> : <X className="size-3.5" aria-hidden />}
              {c.label}: <span className="num font-medium">{c.value.toFixed(2)}:1</span> {c.value >= c.min ? `passes ${c.min}:1` : `below ${c.min}:1`}
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2 pt-1">
          <Button variant="primary" onClick={save} disabled={!dirty || pending}>{pending ? "Saving…" : "Save branding"}</Button>
          <Button variant="ghost" onClick={() => { setName(initial.name); setProduct(initial.product); setHue(initial.hue); }} disabled={!dirty}>Reset to tenant default</Button>
        </div>
        <p className="text-[12px] text-ink-3">Applies to every workspace of this tenant. Workspace owners can also change it in Settings → Branding; support sessions cannot.</p>
      </div>
      <div {...brandScope(hue)} aria-label={`Preview of ${name} branding at hue ${hue}`} role="img"
        className="grid h-[200px] w-full grid-cols-[30%_1fr] overflow-hidden rounded-md border border-line">
        <div className="flex min-w-0 flex-col gap-2 bg-navy-900 p-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <TenantMonogram letter={initial.monogram} size={24} radius={5} />
            <div className="min-w-0 leading-tight"><div className="truncate text-[12px] font-semibold text-navy-ink">{name || "Brand"}</div><div className="truncate text-12 text-navy-ink-2">{product}</div></div>
          </div>
          {["Pipeline", "Leads", "Campaigns"].map((n, i) => (
            <div key={n} className={cn("relative flex h-7 items-center rounded-[4px] px-2 text-12", i === 0 ? "bg-navy-800 text-navy-ink" : "text-navy-ink-2")}>
              {i === 0 && <span className="absolute inset-y-1.5 start-0 w-[3px] rounded-e-full bg-accent-on-navy" />}<span className="truncate">{n}</span>
            </div>
          ))}
        </div>
        <div className="flex min-w-0 flex-col justify-between bg-paper p-4">
          <span className="inline-flex h-8 w-fit items-center rounded-sm bg-accent px-3 text-[12px] font-medium text-accent-ink">Add lead</span>
          <div className="flex h-20 items-end gap-2">
            {[40, 65, 50, 85].map((h, i) => <span key={i} className="w-6 rounded-t-[3px]" style={{ height: `${h}%`, background: "var(--chart-1)" }} />)}
          </div>
        </div>
      </div>
    </div>
  );
}
