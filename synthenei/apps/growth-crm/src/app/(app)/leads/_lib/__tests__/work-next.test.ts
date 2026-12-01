import { describe, expect, it } from "vitest";
import { pickNextLead } from "../work-next";
import { matchesView, isFollowUpOverdue } from "../sales";
import type { Lead } from "@/lib/data/types";

const NOW = Date.parse("2026-12-02T10:00:00Z");
const mk = (o: Partial<Lead> & { id: string }): Lead => ({
  name: o.id, title: "", accountId: "a", email: "", phone: "", city: "Chennai" as Lead["city"], stage: "contacted" as Lead["stage"], ownerId: "me", status: "contacted",
  channel: "whatsapp" as Lead["channel"], campaignId: null, utm: { source: "", medium: "", campaign: null }, firstTouch: "whatsapp" as Lead["channel"], lastTouch: "whatsapp" as Lead["channel"],
  createdAt: "2026-11-20T00:00:00Z", lastTouchAt: "2026-11-25T00:00:00Z", firstResponseMins: null, nextActionAt: null, nextAction: null, score: 50, scoreFactors: [],
  consent: { followup: true, marketing: false, whatsapp: false, at: "", noticeVersion: "v1" }, potentialValue: 0, tags: [], ...o,
}) as Lead;
const never = () => false;

describe("pickNextLead", () => {
  it("offers the oldest overdue follow-up first", () => {
    const a = mk({ id: "a", nextActionAt: "2026-12-01T09:00:00Z", score: 10 });
    const b = mk({ id: "b", nextActionAt: "2026-11-30T09:00:00Z", score: 10 });
    const hot = mk({ id: "hot", score: 95 });
    expect(pickNextLead([hot, a, b], "me", NOW, never)).toBe("b");
  });
  it("then an SLA breach, then an untouched lead, then the best score", () => {
    const sla = mk({ id: "sla" }), fresh = mk({ id: "fresh", createdAt: "2026-12-02T08:00:00Z", lastTouchAt: "2026-12-02T08:00:00Z", score: 30 }), high = mk({ id: "high", score: 90 });
    expect(pickNextLead([high, fresh, sla], "me", NOW, (l) => l.id === "sla")).toBe("sla");
    expect(pickNextLead([high, fresh], "me", NOW, never)).toBe("fresh");
    expect(pickNextLead([high, mk({ id: "low", score: 20 })], "me", NOW, never)).toBe("high");
  });
  it("ignores leads that are not open or not offered, and other people's leads when own exist", () => {
    const won = mk({ id: "won", stage: "won" as Lead["stage"], nextActionAt: "2026-11-01T00:00:00Z" });
    const dq = mk({ id: "dq", status: "disqualified", nextActionAt: "2026-11-01T00:00:00Z" });
    const other = mk({ id: "other", ownerId: "you", nextActionAt: "2026-11-01T00:00:00Z" });
    const own = mk({ id: "own" });
    expect(pickNextLead([won, dq, other, own], "me", NOW, never)).toBe("own");
  });
  it("falls back to unassigned leads and returns null when nothing is left", () => {
    const un = mk({ id: "un", ownerId: "" });
    expect(pickNextLead([un, mk({ id: "x", ownerId: "you" })], "me", NOW, never)).toBe("un");
    expect(pickNextLead([mk({ id: "x", ownerId: "you" })], "me", NOW, never)).toBeNull();
    expect(pickNextLead([], "me", NOW, never)).toBeNull();
  });
  it("can skip the lead the rep just left", () => {
    expect(pickNextLead([mk({ id: "a", score: 90 }), mk({ id: "b", score: 80 })], "me", NOW, never, "a")).toBe("b");
  });
});

describe("follow-up overdue view", () => {
  it("is open leads with a planned time in the past", () => {
    expect(isFollowUpOverdue(mk({ id: "a", nextActionAt: "2026-12-02T09:59:00Z" }), NOW)).toBe(true);
    expect(isFollowUpOverdue(mk({ id: "a", nextActionAt: "2026-12-02T10:01:00Z" }), NOW)).toBe(false);
    expect(isFollowUpOverdue(mk({ id: "a", nextActionAt: null }), NOW)).toBe(false);
    expect(isFollowUpOverdue(mk({ id: "a", stage: "lost" as Lead["stage"], nextActionAt: "2026-11-01T00:00:00Z" }), NOW)).toBe(false);
  });
  it("matchesView agrees", () => {
    const ctx = { uid: "me", nowMs: NOW, isToday: () => false, slaBreached: () => false };
    expect(matchesView("overdue", mk({ id: "a", nextActionAt: "2026-11-01T00:00:00Z" }), ctx)).toBe(true);
    expect(matchesView("overdue", mk({ id: "a" }), ctx)).toBe(false);
    expect(matchesView("all", mk({ id: "a" }), ctx)).toBe(true);
  });
});
