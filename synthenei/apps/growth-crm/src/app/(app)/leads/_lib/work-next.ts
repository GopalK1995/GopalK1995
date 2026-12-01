// "Work next lead" (AUD-134, UXB-078): the one lead a rep should open now, chosen the same way every time so the button is predictable.
// Pool: the viewer's own open leads; when there are none, unassigned open leads (a rep may pick one up). Within the pool, in order:
//   1. a follow-up that is overdue (oldest planned time first)
//   2. an SLA breach (oldest enquiry first)
//   3. a lead nobody has touched since it arrived (highest score first)
//   4. everything else by score, then oldest touch
// Disqualified and converted leads are never offered. Pure: no I/O.
import type { Lead } from "@/lib/data/types";
import { isFollowUpOverdue } from "./sales";

type Pick_ = Pick<Lead, "id" | "ownerId" | "stage" | "status" | "nextActionAt" | "createdAt" | "lastTouchAt" | "score">;

export function pickNextLead<T extends Pick_>(leads: T[], uid: string, nowMs: number, slaBreached: (l: T) => boolean, skipId?: string): string | null {
  const open = leads.filter((l) => l.stage !== "won" && l.stage !== "lost" && l.status !== "disqualified" && l.status !== "converted" && l.id !== skipId);
  const mine = open.filter((l) => l.ownerId === uid);
  const pool = mine.length ? mine : open.filter((l) => !l.ownerId);
  if (!pool.length) return null;
  const rank = (l: T): number => (isFollowUpOverdue(l, nowMs) ? 0 : slaBreached(l) ? 1 : l.lastTouchAt <= l.createdAt ? 2 : 3);
  const sorted = [...pool].sort((a, b) => {
    const ra = rank(a), rb = rank(b);
    if (ra !== rb) return ra - rb;
    if (ra === 0) return (a.nextActionAt ?? "").localeCompare(b.nextActionAt ?? "");
    if (ra === 1) return a.createdAt.localeCompare(b.createdAt);
    return b.score - a.score || a.lastTouchAt.localeCompare(b.lastTouchAt) || a.id.localeCompare(b.id);
  });
  return sorted[0].id;
}
