"use client";
// Activity timeline merging activities, web events and messages (spec 5 /leads/[id]) with a type filter.
import { EmptyState } from "@/components/ui/states";
import { useState } from "react";
import { CalendarCheck, Globe, Mail, MessageCircle, Phone, Settings2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { MeetingMenu, type MeetingInfo } from "./meeting-menu";

export type TimelineCat = "call" | "whatsapp" | "email" | "meeting" | "web" | "system";
export type TimelineItem = { id: string; at: string; when: string; day: string; cat: TimelineCat; title: string; detail?: string; by?: string; inbound?: boolean; meeting?: MeetingInfo };
const CATS: { key: "all" | TimelineCat; label: string }[] = [
  { key: "all", label: "All" }, { key: "call", label: "Calls" }, { key: "whatsapp", label: "WhatsApp" }, { key: "email", label: "Email" },
  { key: "meeting", label: "Meetings" }, { key: "web", label: "Web events" }, { key: "system", label: "System" },
];
const ICON: Record<TimelineCat, typeof Phone> = { call: Phone, whatsapp: MessageCircle, email: Mail, meeting: CalendarCheck, web: Globe, system: Settings2 };

export function Timeline({ items, leadId, today, canWork = false }: { items: TimelineItem[]; leadId?: string; today?: string; canWork?: boolean }) {
  const [cat, setCat] = useState<"all" | TimelineCat>("all");
  const [more, setMore] = useState(false);
  const shown = items.filter((i) => cat === "all" || i.cat === cat);
  const list = more ? shown : shown.slice(0, 14);
  let lastDay = "";
  return (
    <div>
      <div role="radiogroup" aria-label="Filter timeline" className="flex flex-wrap gap-1 pb-3">
        {CATS.map((c) => {
          const n = c.key === "all" ? items.length : items.filter((i) => i.cat === c.key).length;
          return (
            <button key={c.key} type="button" role="radio" aria-checked={cat === c.key} onClick={() => setCat(c.key)} disabled={!n && c.key !== "all"}
              className={cn("inline-flex h-8 shrink-0 items-center gap-1 rounded-sm border px-2.5 text-[12px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40",
                cat === c.key ? "border-accent bg-accent-soft text-accent-strong" : "border-line-strong bg-surface text-ink-2 hover:text-ink")}>
              {c.label}<span className="num text-12 opacity-70">{n}</span>
            </button>
          );
        })}
      </div>
      {!list.length ? (
        <EmptyState variant="inline" icon={false} title="Nothing of this type yet" />
      ) : (
        <ol className="relative">
          {list.map((i) => {
            const I = ICON[i.cat];
            const header = i.day !== lastDay; lastDay = i.day;
            return (
              <li key={i.id}>
                {header && <div className="eyebrow mb-2 mt-3 first:mt-0">{i.day}</div>}
                <div className="grid grid-cols-[28px_1fr] gap-3 pb-3">
                  <span className={cn("mt-0.5 grid size-7 place-items-center rounded-sm border", i.inbound ? "border-accent/30 bg-accent-soft text-accent-strong" : "border-line bg-paper text-ink-3")}>
                    <I className="size-3.5" aria-hidden />
                  </span>
                  <div className="min-w-0 border-b border-line pb-3">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className={cn("min-w-0 text-[13px] font-medium text-ink", i.meeting?.cancelled && "text-ink-3 line-through")}>{i.title}</span>
                      <span className="flex shrink-0 items-center gap-1">
                        <time dateTime={i.at} className="text-[12px] text-ink-3 num">{i.when}</time>
                        {canWork && leadId && today && i.meeting && !i.meeting.cancelled && <MeetingMenu leadId={leadId} meeting={i.meeting} today={today} title={i.title} />}
                      </span>
                    </div>
                    {i.detail && <p className="mt-0.5 whitespace-pre-line text-[13px] leading-5 text-ink-2">{i.detail}</p>}
                    {i.by && <p className="mt-0.5 text-[12px] text-ink-3">{i.by}</p>}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {shown.length > 14 && (
        <button type="button" onClick={() => setMore((m) => !m)} className="text-[13px] font-medium text-accent hover:underline">{more ? "Show fewer" : `Show all ${shown.length}`}</button>
      )}
    </div>
  );
}
