import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: async () => ({ auth: {} }) }));
vi.mock("@/lib/auth/actions", () => ({ completeLogin: vi.fn() }));
const who = vi.hoisted(() => ({ email: null as string | null }));
vi.mock("@/lib/auth/leave", () => ({ signedInEmail: async () => who.email }));
import { GET } from "../route";

const go = async (q: string) => (await GET(new NextRequest(`https://crm.example.test/auth/callback${q}`))).headers.get("location");

describe("auth callback", () => {
  it("passes an implicit-flow invitation (tokens only in the fragment) on to the accept page", async () => {
    expect(await go("?next=/auth/accept-invite")).toBe("https://crm.example.test/auth/accept-invite");
  });
  it("still refuses an empty callback for anything else", async () => {
    expect(await go("?next=/auth/set-password")).toBe("https://crm.example.test/auth/accept-invite?link=expired");
  });
  it("never spends a reset or invite link on top of a signed-in user", async () => {
    who.email = "owner@example.test";
    expect(await go("?code=abc&next=/auth/set-password")).toContain("/auth/accept-invite?then=%2Fauth%2Fcallback%3F");
    who.email = null;
  });
  it("opening an invite or reset token link spends nothing: it only shows the Accept page", async () => {
    // the mocked client has no verifyOtp, so any attempt to spend the token would throw
    for (const type of ["invite", "recovery"])
      expect(await go(`?token_hash=h&type=${type}`)).toBe(`https://crm.example.test/auth/accept-invite?token_hash=h&type=${type}`);
  });
});
