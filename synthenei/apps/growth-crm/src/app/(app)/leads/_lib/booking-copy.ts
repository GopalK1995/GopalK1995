// Honest booking copy. A booking is a meeting activity plus a reminder task in the CRM. No code path from the lead page writes to a
// calendar, sends an invite or mints a Meet link (the Google Calendar connector's createCalendarEvent is not called from here),
// so the wording never depends on a link existing, whatever the connection state.
import { isOnlineMode } from "./persist";

export const calendarNotice = (calendarConnected: boolean): string => calendarConnected
  ? "Google Calendar is connected, but bookings are not sent to it yet: this saves the booking and a reminder task in the CRM only. No calendar invite or Meet link is sent."
  : "Google Calendar is not connected: this saves the booking and a reminder task in the CRM only. No calendar invite or Meet link is sent.";

export const bookingSavedMessage = (date: string, time: string, minutes: number, mode: string): string =>
  `Booking saved in the CRM for ${date}, ${time} IST (${minutes} min, ${isOnlineMode(mode) ? "online, no link yet" : mode})`;
export const BOOKING_SAVED_SUB = "A reminder task was created. No calendar invite or Meet link was sent.";
export const bookingRescheduledMessage = (date: string, time: string): string => `Booking moved to ${date}, ${time} IST`;
export const BOOKING_CANCELLED_MESSAGE = "Booking cancelled";

/** What the timeline row calls the mode: an online mode never reads like a link exists. */
export const modeLabel = (mode: string): string => (isOnlineMode(mode) ? "Online (no link yet)" : mode);
