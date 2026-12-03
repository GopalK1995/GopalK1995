import { describe, expect, it } from "vitest";
import { needsStepUp, SET_PASSWORD_STEP_UP } from "../step-up";

const client = (currentLevel: string, nextLevel: string) => ({ auth: { mfa: { getAuthenticatorAssuranceLevel: async () => ({ data: { currentLevel, nextLevel } }) } } });

describe("needsStepUp", () => {
  it("asks for the code when an authenticator is enrolled but not yet used", async () => {
    expect(await needsStepUp(client("aal1", "aal2"))).toBe(true);
  });
  it("lets a verified session or an account without an authenticator through", async () => {
    expect(await needsStepUp(client("aal2", "aal2"))).toBe(false);
    expect(await needsStepUp(client("aal1", "aal1"))).toBe(false);
  });
  it("returns to set-password after the code", () => {
    expect(SET_PASSWORD_STEP_UP).toBe("/auth/mfa?next=%2Fauth%2Fset-password");
  });
});
