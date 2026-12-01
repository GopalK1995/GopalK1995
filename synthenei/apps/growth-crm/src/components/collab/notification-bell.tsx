"use client";
// Top-bar bell. Server passes the initial unread count; in a real session the count then follows postgres_changes on
// `notifications` filtered to this user (RLS: user_id = auth.uid()). No row data is read from the payload: any change
// triggers a count refetch. Demo sessions never open a connection.
import { Bell } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { badgeLabel, UNREAD_CAP } from "@/lib/notify/badge";
import { fill, type Strings } from "./strings";

export function NotificationBell({ initialCount, userId, workspaceId, demo, s }: {
  initialCount: number; userId: string; workspaceId: string; demo: boolean; s: Strings;
}) {
  const [count, setCount] = useState(initialCount);
  const [live, setLive] = useState(false);

  useEffect(() => {
    if (demo) return;
    // AUD-106: the Supabase browser client (realtime socket) is fetched after first paint, not in the initial bundle.
    let off = false, cleanup: (() => void) | undefined;
    const start = async () => {
      const { getRealtime } = await import("@/lib/realtime/client");
      const sb = getRealtime(); // the tab's single browser client (src/lib/realtime/client.ts), not a second one
      if (off || !sb) return;
      const refetch = async () => {
        const { data, error } = await sb.from("notifications").select("id").eq("user_id", userId).eq("workspace_id", workspaceId).is("read_at", null).limit(UNREAD_CAP);
        if (!error && data) setCount(data.length);
      };
      const ch = sb.channel(`notif:${userId}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` }, () => { void refetch(); })
        .subscribe((status: string) => setLive(status === "SUBSCRIBED"));
      cleanup = () => { void sb.removeChannel(ch); };
    };
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (h: number) => void };
    const idle = w.requestIdleCallback ? w.requestIdleCallback(() => { void start(); }, { timeout: 3000 }) : window.setTimeout(() => { void start(); }, 1500);
    return () => {
      off = true;
      if (w.cancelIdleCallback) w.cancelIdleCallback(idle); else window.clearTimeout(idle);
      cleanup?.();
    };
  }, [demo, userId, workspaceId]);

  const label = badgeLabel(count);
  return (
    <Link href="/notifications" aria-label={count > 0 ? fill(s.bellLabelUnread, { n: label }) : s.bellLabel}
      title={demo || live ? s.bellLabel : s.bellOffline}
      className="relative inline-grid size-8 place-items-center rounded-control text-ink-2 hover:bg-paper-2 hover:text-ink" data-testid="notification-bell">
      <Bell className="size-[17px]" strokeWidth={1.75} aria-hidden />
      {count > 0 && (
        <span className="num absolute -end-0.5 -top-0.5 min-w-4 rounded-chip bg-danger px-1 text-center text-12 font-semibold leading-4 text-accent-ink" data-testid="unread-count" aria-live="polite">{label}</span>
      )}
    </Link>
  );
}
