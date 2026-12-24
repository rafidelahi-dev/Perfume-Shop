import { describe, expect, it } from "vitest";
import { decantAnswer, publicDescription } from "@/lib/fragranceCopy";

describe("fragranceCopy", () => {
  it("removes the internal review note and keeps the rest", () => {
    expect(publicDescription("Creed Viking — a woody fragrance. Profile pending admin review.")).toBe(
      "Creed Viking — a woody fragrance."
    );
    expect(publicDescription("A creamy gourmand.")).toBe("A creamy gourmand.");
    expect(publicDescription(null)).toBe("");
  });

  it("only says yes when a decant is listed", () => {
    expect(decantAnswer("X", ["intact", "Decant"])).toMatch(/^Yes/);
    expect(decantAnswer("X", ["intact", "partial"])).toBe(
      "Not right now. X is currently listed on Cloud PerfumeBD as: full bottle, partial."
    );
    expect(decantAnswer("X", [])).toMatch(/^No live listing/);
  });
});
