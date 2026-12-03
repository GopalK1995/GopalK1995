// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { refreshSupabaseCookies } from "../middleware-refresh";

const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = (exp: number) => `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: "u", exp })}.sig`;
const request = (exp: number) => {
  const session = { access_token: jwt(exp), refresh_token: "old", expires_at: exp, expires_in: 3600, token_type: "bearer", user: { id: "u" } };
  return new NextRequest("http://localhost/pipeline", { headers: { cookie: `sb-proj-auth-token=base64-${b64(session)}` } });
};

describe("refreshSupabaseCookies", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
  const env = () => { vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://proj.supabase.co"); vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon"); };
  it("renews an expired token once and returns the cookie to store", async () => {
    env();
    const next = Math.floor(Date.now() / 1000) + 3600;
    const fetch = vi.fn(async () => new Response(JSON.stringify({ access_token: jwt(next), refresh_token: "new", expires_in: 3600, expires_at: next, token_type: "bearer", user: { id: "u" } }), { status: 200, headers: { "content-type": "application/json" } }));
    vi.stubGlobal("fetch", fetch);
    const req = request(Math.floor(Date.now() / 1000) - 60);
    const out = await refreshSupabaseCookies(req);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(out.some((c) => c.name === "sb-proj-auth-token" && c.value.length > 0)).toBe(true);
    expect(req.cookies.get("sb-proj-auth-token")?.value).toBe(out.find((c) => c.name === "sb-proj-auth-token")!.value);
  });
  it("makes no call for a fresh token or without a Supabase cookie", async () => {
    env();
    const fetch = vi.fn(); vi.stubGlobal("fetch", fetch);
    expect(await refreshSupabaseCookies(request(Math.floor(Date.now() / 1000) + 3000))).toEqual([]);
    expect(await refreshSupabaseCookies(new NextRequest("http://localhost/"))).toEqual([]);
    expect(fetch).not.toHaveBeenCalled();
  });
});
