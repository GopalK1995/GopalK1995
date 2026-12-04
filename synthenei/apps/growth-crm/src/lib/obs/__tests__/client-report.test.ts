import { describe, expect, it } from "vitest";
import { MAX_BODY, cleanPath, parseReport, slowest } from "../client-report";

describe("client reports", () => {
  it("drops query strings, ids and tokens from paths", () => {
    expect(cleanPath("https://x.example/leads/ed3af392-414a-465f-9f29-71012d79bf76?email=a@b.c")).toBe("/leads/:id");
    expect(cleanPath("/unsubscribe/abc.def.ghi")).toBe("/unsubscribe/:token");
  });
  it("keeps only known fields and refuses junk or oversized bodies", () => {
    expect(parseReport(JSON.stringify({ t: "nav", from: "/", to: "/pipeline", ms: 4200.4, extra: "x" }))).toMatchObject({ t: "nav", to: "/pipeline", ms: 4200, stalled: false });
    expect(parseReport(JSON.stringify({ t: "other" }))).toBeNull();
    expect(parseReport("not json")).toBeNull();
    expect(parseReport("x".repeat(MAX_BODY + 1))).toBeNull();
  });
  it("lists the slowest requests since the click with time to first byte", () => {
    const e = (name: string, startTime: number, duration: number) => ({ name, startTime, duration, requestStart: startTime, responseStart: startTime + 10 });
    expect(slowest([e("/old", 1, 999), e("/a", 100, 20), e("/b", 110, 500)], 50).map((x) => [x.path, x.ms, x.ttfb])).toEqual([["/b", 500, 10], ["/a", 20, 10]]);
  });
});
