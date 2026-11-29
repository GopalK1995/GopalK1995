"use client";
// Back link that keeps the list's filters, and Previous / Next within the list the rep came from (AUD-141).
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import { backHref, neighbours, readListContext, type ListContext } from "../../_lib/list-context";

function useListContext(): ListContext | null {
  const [c, setC] = useState<ListContext | null>(null);
  useEffect(() => { setC(readListContext()); }, []);
  return c;
}

export function LeadBackLink({ label }: { label: string }) {
  const c = useListContext();
  return <Link href={backHref(c)} className="inline-flex items-center gap-1 hover:text-ink"><ArrowLeft className="size-3.5" aria-hidden />{label}</Link>;
}

const btn = "inline-flex size-9 items-center justify-center rounded-sm border border-line-strong bg-surface text-ink-2 outline-none hover:bg-paper-2 hover:text-ink focus-visible:ring-2 focus-visible:ring-ring";
const off = "inline-flex size-9 items-center justify-center rounded-sm border border-line text-ink-3 opacity-50";

export function LeadPrevNext({ id, noun }: { id: string; noun: string }) {
  const c = useListContext();
  const n = neighbours(c, id);
  if (!n || !c) return null;
  const href = (to: string) => `/leads/${to}`;
  return (
    <nav aria-label={`Move through the list you came from`} className="flex items-center gap-1.5">
      {n.prev ? <Link href={href(n.prev)} className={btn} aria-label={`Previous ${noun}`} prefetch={false}><ChevronLeft className="size-4" aria-hidden /></Link> : <span className={off} aria-hidden><ChevronLeft className="size-4" /></span>}
      <span className="min-w-14 text-center text-[12px] text-ink-3 num">{n.pos} of {n.total}</span>
      {n.next ? <Link href={href(n.next)} className={btn} aria-label={`Next ${noun}`} prefetch={false}><ChevronRight className="size-4" aria-hidden /></Link> : <span className={off} aria-hidden><ChevronRight className="size-4" /></span>}
    </nav>
  );
}
