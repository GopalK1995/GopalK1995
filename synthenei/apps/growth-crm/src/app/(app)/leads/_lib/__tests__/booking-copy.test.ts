// QA 5 Dec 2026: the toast said "scheduled ... Google Meet" and the timeline showed "Google Meet" with no link, but nothing is sent to a calendar.
import { describe, expect, it } from "vitest";
import { BOOKING_SAVED_SUB, bookingSavedMessage, calendarNotice, modeLabel } from "../booking-copy";

describe("honest booking copy", () => {
  it("says what will and will not happen when no calendar is connected", () => {
    const n = calendarNotice(false);
    expect(n).toContain("not connected");
    expect(n).toContain("CRM only");
    expect(n).toContain("No calendar invite or Meet link is sent");
  });
  it("does not claim a calendar sync even when Google Calendar is connected", () => {
    const n = calendarNotice(true);
    expect(n).toContain("not sent to it yet");
    expect(n).toContain("No calendar invite or Meet link is sent");
  });
  it("success toast says saved in the CRM and never claims a Meet", () => {
    const m = bookingSavedMessage("2026-12-06", "17:30", 30, "Google Meet");
    expect(m).toMatch(/^Booking saved in the CRM/);
    expect(m).toContain("no link yet");
    expect(m).not.toMatch(/scheduled|Google Meet/i);
    expect(BOOKING_SAVED_SUB).toContain("No calendar invite");
    expect(bookingSavedMessage("2026-12-06", "17:30", 30, "Phone")).toContain("Phone");
  });
  it("timeline label for an online mode reads as no link yet", () => {
    expect(modeLabel("Google Meet")).toBe("Online (no link yet)");
    expect(modeLabel("Video call")).toBe("Online (no link yet)");
    expect(modeLabel("Phone")).toBe("Phone");
  });
});
