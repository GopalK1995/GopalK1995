import { describe, expect, it } from "vitest";
import en from "../../../../messages/en/reviews.json";
import { importKey, parseRating, parseReviewDate, parseReviewImport } from "../import";
import { mergeReviews, summarise, toItem } from "../model";

const now = new Date("2026-12-05T06:00:00Z");

describe("review import", () => {
  it("reads CSV and pasted tab rows, with quoted commas", () => {
    for (const text of ['rating,reviewer,date,review,reply\n5,Test Person,30/11/2026,"Good, quick",Thanks', "Stars\tName\tDate\tComment\tReply\n5\tTest Person\t2026-11-30\tGood, quick\tThanks"]) {
      const p = parseReviewImport(text, now);
      expect(p.ok && p.rows).toMatchObject([{ rating: 5, author: "Test Person", text: "Good, quick", reply: "Thanks", reviewedAt: "2026-11-30T12:00:00.000Z" }]);
    }
  });
  it("rejects bad rows by number and never guesses", () => {
    const p = parseReviewImport("rating,reviewer,date\n4.5,A,\n5,B,2 weeks ago\n3,,\n2,C,31/02/2026\n1,D,", now);
    expect(p.ok && p.rejected).toEqual([{ rowNo: 2, reason: "rating" }, { rowNo: 3, reason: "date" }, { rowNo: 4, reason: "no_content" }, { rowNo: 5, reason: "date" }]);
    expect(p.ok && p.rows).toMatchObject([{ rating: 1, author: "D", reviewedAt: null }]);
  });
  it("needs a rating heading and some rows", () => {
    expect(parseReviewImport("5,A,good\n4,B,ok", now)).toEqual({ ok: false, code: "no_rating_column" });
    expect(parseReviewImport("  ", now)).toEqual({ ok: false, code: "empty" });
  });
  it("deduplicates by reviewer, day, stars and words", () => {
    const p = parseReviewImport("rating,reviewer,review\n5,A,Great  place\n5,a,great place\n4,A,great place", now);
    expect(p.ok && [p.rows.length, p.repeated]).toEqual([2, 1]);
    expect(importKey({ rating: 5, author: "A", text: "x", reviewedAt: null })).toMatch(/^import:[0-9a-f]{32}$/);
  });
  it("parses ratings and dates", () => {
    expect(["5", "4.0", "3 stars", "FIVE", "2/5", "0", "6"].map(parseRating)).toEqual([5, 4, 3, 5, 2, null, null]);
    expect(parseReviewDate("Nov 3, 2026", now)).toBe("2026-11-03T12:00:00.000Z");
    expect(parseReviewDate("3 Nov 2026", now)).toBe("2026-11-03T12:00:00.000Z");
    expect(parseReviewDate("2027-01-01", now)).toBeNull();
  });
});

describe("review summary", () => {
  const row = (id: string, over: Record<string, unknown> = {}) => toItem({ id, rating: 5, author_name: "A", review_text: "x", external_id: `import:${id}`, integration_id: null, reply_status: "none", ...over });
  it("counts by star and averages", () => {
    expect(summarise([row("1"), row("2", { rating: 2 })])).toMatchObject({ total: 2, average: 3.5, byStar: { 5: 1, 2: 1, 1: 0 }, imported: 2 });
    expect(summarise([]).average).toBeNull();
  });
  it("does not count an imported review twice once Google syncs it", () => {
    const items = mergeReviews([row("1"), row("2", { integration_id: "c", external_id: "g1", external_reply: "Thanks" })]);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ source: "google", reply: "replied", replyText: "Thanks" });
  });
});

describe("review messages", () => {
  it("have no dotted keys: next-intl reads a dot as nesting and would print the key name", () => {
    const walk = (o: object): string[] => Object.entries(o).flatMap(([k, v]) => [k, ...(v && typeof v === "object" ? walk(v) : [])]);
    expect(walk(en).filter((k) => k.includes("."))).toEqual([]);
  });
});
