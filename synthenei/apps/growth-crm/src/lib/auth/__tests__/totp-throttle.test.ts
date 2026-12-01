import { describe, expect, it } from "vitest";
import { totpAttemptAllowed } from "../totp-throttle";
import { memoryStore } from "../../security/rate-limit";

describe("TOTP attempt lock (AUD-113)", () => {
  it("allows five attempts per factor and locks the sixth, regardless of who asks", async () => {
    const store = memoryStore();
    const out: boolean[] = [];
    for (let i = 0; i < 7; i++) out.push(await totpAttemptAllowed("factor-1", { store, now: 0 }));
    expect(out).toEqual([true, true, true, true, true, false, false]);
    expect(await totpAttemptAllowed("factor-2", { store, now: 0 })).toBe(true); // another factor is independent
    expect(await totpAttemptAllowed("factor-1", { store, now: 15 * 60_000 + 1 })).toBe(true); // unlocks after the window
  });
});
