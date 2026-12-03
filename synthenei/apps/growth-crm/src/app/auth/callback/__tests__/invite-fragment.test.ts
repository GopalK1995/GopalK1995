import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: async () => ({ auth: {} }) }));
vi.mock("@/lib/auth/actions", () => ({ completeLogin: vi.fn() }));
import { GET } from "../route";

const go = async (q: string) => (await GET(new NextRequest(`https://crm.example.test/auth/callback${q}`))).headers.get("location");

describe("auth callback", () => {
  it("passes an implicit-flow invitation (tokens only in the fragment) on to the accept page", async () => {
    expect(await go("?next=/auth/accept-invite")).toBe("https://crm.example.test/auth/accept-invite");
  });
  it("still refuses an empty callback for anything else", async () => {
    expect(await go("?next=/auth/set-password")).toBe("https://crm.example.test/login?error=link");
  });
});
