import { describe, expect, it } from "vitest";
import { decantAnswer, metaDescription, publicDescription } from "@/lib/fragranceCopy";

describe("fragranceCopy", () => {
  it("removes the internal review note and keeps the rest", () => {
    expect(publicDescription("Creed Viking — a woody fragrance. Profile pending admin review.")).toBe(
      "Creed Viking — a woody fragrance."
    );
    expect(publicDescription("A creamy gourmand.")).toBe("A creamy gourmand.");
    expect(publicDescription(null)).toBe("");
  });

  it("mentions prices in the search description only when a priced listing exists", () => {
    const p = {
      name: "Vision", brand: "Jaguar", accords: ["fruity", "sweet", "woody", "fresh"],
      top_notes: ["pineapple", "cardamom"], heart_notes: ["pineapple", "red apple"], base_notes: ["musk"],
      meta_description: "Jaguar Vision in Bangladesh — compare decant prices (5ml/10ml/30ml) from verified sellers. Read reviews & find cheapest sellers near you.",
    };
    expect(metaDescription(p, false)).toBe(
      "Jaguar Vision in Bangladesh: fruity, sweet and woody scent with pineapple, cardamom and red apple. See full notes or request it from sellers."
    );
    expect(metaDescription(p, true)).toMatch(/See seller prices in BDT/);
    const written = { ...p, meta_description: "Rasasi X: fresh scent. Compare prices, reviews and sellers in Bangladesh." };
    expect(metaDescription(written, false)).toBe("Rasasi X: fresh scent. See notes or request it in Bangladesh.");
    expect(metaDescription({ ...p, meta_description: "My own text." }, false)).toBe("My own text.");
    expect(metaDescription({ ...p, meta_description: null, accords: [], top_notes: [], heart_notes: [], base_notes: [] }, false)).toMatch(
      /^Jaguar Vision in Bangladesh\. See/
    );
  });

  it("only says yes when a decant is listed", () => {
    expect(decantAnswer("X", ["intact", "Decant"])).toMatch(/^Yes/);
    expect(decantAnswer("X", ["intact", "partial"])).toBe(
      "Not right now. X is currently listed on Cloud PerfumeBD as: full bottle, partial."
    );
    expect(decantAnswer("X", [])).toMatch(/^No live listing/);
  });
});
