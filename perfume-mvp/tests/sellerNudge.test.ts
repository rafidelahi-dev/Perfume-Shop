import { describe, expect, it } from "vitest";
import { pickNudgeTargets, type NudgeProfile } from "@/lib/sellerNudge";

const NOW = Date.parse("2026-12-02T00:00:00Z");
const day = (n: number) => new Date(NOW - n * 86400000).toISOString();
const p = (id: string, over: Partial<NudgeProfile> = {}): NudgeProfile => ({ id, email: `${id}@x.com`, display_name: id, created_at: day(30), digest_opt_out: false, ...over });
const run = (profiles: NudgeProfile[], l: Record<string, { count: number; lastAt: string | null }> = {}, d: Record<string, number> = {}, n: Record<string, string> = {}) =>
  pickNudgeTargets({ profiles, listingsByUser: new Map(Object.entries(l)), draftsByUser: new Map(Object.entries(d)), lastNudgeByUser: new Map(Object.entries(n)), now: NOW }).map((t) => `${t.profile.id}:${t.kind}`);

describe("pickNudgeTargets", () => {
  it("picks the right nudge per seller state", () => {
    expect(run([p("a"), p("b"), p("c"), p("d")], { b: { count: 1, lastAt: day(20) }, c: { count: 3, lastAt: day(2) }, d: { count: 1, lastAt: day(2) } }, { d: 2 }))
      .toEqual(["a:first_listing", "b:refresh_shop", "d:finish_drafts"]);
  });
  it("skips opted-out, no-email, brand-new and recently nudged accounts", () => {
    expect(run([p("a", { digest_opt_out: true }), p("b", { email: null }), p("c", { created_at: day(1) }), p("d")], {}, {}, { d: day(5) })).toEqual([]);
  });
  it("nudges again after the cooldown", () => {
    expect(run([p("a")], {}, {}, { a: day(20) })).toEqual(["a:first_listing"]);
  });
});
