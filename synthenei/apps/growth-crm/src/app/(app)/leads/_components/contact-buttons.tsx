"use client";
// Call (tel:) and WhatsApp (wa.me) buttons for a lead, on the lead page and as list-row quick actions.
// Render only where the caller already holds the phone (masked roles never receive it, so they get nothing).
// Opening is never blocked by logging: the link is a plain anchor; the click also records "started / opened" on the timeline.
import { useRef } from "react";
import { useRouter } from "next/navigation";
import { MessageCircle, Phone } from "lucide-react";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { telHref, waHref, type ContactChannel } from "@/lib/contact-links";
import { logContactOpened } from "../contact-actions";

const base = "inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-sm border border-line-strong bg-surface px-3 text-[13px] font-medium text-ink hover:bg-paper-2";

export function ContactButtons({ leadId, name, phone, canLog, variant = "full", className }: {
  leadId: string; name: string; phone: string | null | undefined; canLog: boolean; variant?: "full" | "icon"; className?: string;
}) {
  const sent = useRef<Record<string, number>>({});
  const router = useRouter();
  const tel = telHref(phone), wa = waHref(phone);
  if (!tel && !wa) return null;

  const record = (channel: ContactChannel) => {
    if (!canLog) return;
    const t = Date.now();
    if (t - (sent.current[channel] ?? 0) < 3000) return; // a double click is one event
    sent.current[channel] = t;
    void logContactOpened(leadId, channel).then((r) => { if (!r.ok) toast(r.message, "The link still opened.", { variant: "error" }); else router.refresh(); }).catch(() => toast("Could not log this on the timeline.", "The link still opened.", { variant: "error" }));
  };
  const icon = variant === "icon";
  return (
    <span className={cn("inline-flex flex-wrap items-center gap-2", className)}>
      {tel && (
        <a href={tel} onClick={() => record("call")} className={base} aria-label={`Call ${name}`}>
          <Phone className="size-4" aria-hidden />{!icon && "Call"}
        </a>
      )}
      {wa && (
        <a href={wa} target="_blank" rel="noopener noreferrer" onClick={() => record("whatsapp")} className={base} aria-label={`WhatsApp ${name} (opens in a new tab)`}>
          <MessageCircle className="size-4" aria-hidden />{!icon && "WhatsApp"}
        </a>
      )}
    </span>
  );
}
