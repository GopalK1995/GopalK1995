"use client";
// URL-driven filters: search + selects write to the query string, so server pages filter and links are shareable.
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/form";
import { Select } from "@/components/ui/controls";

export type FilterDef = { key: string; label: string; options: { value: string; label: string }[] };
export function FilterBar({ filters = [], search, className, children, collapseAfter }: {
  filters?: FilterDef[]; search?: string; className?: string; children?: React.ReactNode;
  /** Show only this many filters inline; the rest sit behind "More filters" (opens by itself when one of them is active). */
  collapseAfter?: number;
}) {
  const router = useRouter(), path = usePathname(), sp = useSearchParams();
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [pending, start] = useTransition();
  const set = (k: string, v: string) => {
    const n = new URLSearchParams(sp.toString());
    if (v) n.set(k, v); else n.delete(k);
    start(() => router.replace(`${path}${n.toString() ? `?${n}` : ""}`, { scroll: false }));
  };
  useEffect(() => { const t = setTimeout(() => { if ((sp.get("q") ?? "") !== q) set("q", q); }, 250); return () => clearTimeout(t); }); // debounce
  const active = filters.filter((f) => sp.get(f.key)).length + (sp.get("q") ? 1 : 0);
  const [more, setMore] = useState(false);
  const split = collapseAfter != null && collapseAfter < filters.length;
  const hidden = split ? filters.slice(collapseAfter) : [];
  const hiddenActive = hidden.filter((f) => sp.get(f.key)).length;
  const showAll = !split || more || hiddenActive > 0;
  const shown = showAll ? filters : filters.slice(0, collapseAfter);
  return (
    <div className={cn("flex flex-wrap items-center gap-2", pending && "opacity-70", className)} role="search">
      {search && (
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-ink-3" aria-hidden />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={search} aria-label={search} className="h-8 w-full rounded-sm ps-8 pe-2 text-[13px]" />
        </div>
      )}
      {shown.map((f) => (
        <label key={f.key} className="relative">
          <span className="sr-only">{f.label}</span>
          <Select value={sp.get(f.key) ?? ""} onValueChange={(v) => set(f.key, v)} aria-label={f.label}
            className={cn("h-8 w-auto min-w-0 rounded-sm text-[12px]", sp.get(f.key) ? "border-accent text-ink" : "text-ink-2")}
            options={[{ value: "", label: `${f.label}: all` }, ...f.options.map((o) => ({ value: o.value, label: o.label }))]} />
        </label>
      ))}
      {split && !showAll && (
        <button type="button" aria-expanded={false} onClick={() => setMore(true)} className="inline-flex h-8 items-center rounded-sm px-2 text-[12px] text-ink-2 hover:bg-paper-2 hover:text-ink">More filters ({hidden.length})</button>
      )}
      {split && showAll && hiddenActive === 0 && (
        <button type="button" aria-expanded onClick={() => setMore(false)} className="inline-flex h-8 items-center rounded-sm px-2 text-[12px] text-ink-2 hover:bg-paper-2 hover:text-ink">Fewer filters</button>
      )}
      {children}
      {active > 0 && <button onClick={() => { setQ(""); start(() => router.replace(path, { scroll: false })); }} className="inline-flex h-8 items-center gap-1 rounded-sm px-2 text-[12px] text-ink-3 hover:bg-paper-2 hover:text-ink"><X className="size-3.5" aria-hidden />Clear {active}</button>}
    </div>
  );
}
