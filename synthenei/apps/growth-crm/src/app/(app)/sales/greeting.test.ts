import { describe, expect, it } from "vitest";
import { greeting } from "./greeting";

describe("greeting follows India time", () => {
  it.each([["2026-12-03T02:00:00Z", "Good morning"], ["2026-12-03T08:00:00Z", "Good afternoon"], ["2026-12-03T17:30:00Z", "Good evening"], ["2026-12-03T22:00:00Z", "Good evening"]])("%s", (at, want) => expect(greeting(at)).toBe(want));
});
