import { describe, expect, it } from "vitest";
import { accordBn } from "@/lib/accordsBn";
import { banglaDescription, decantAnswer, metaDescription, publicDescription } from "@/lib/fragranceCopy";

describe("fragranceCopy", () => {
  it("builds the Bangla description from accords and notes", () => {
    const p = { name: "Sakura", brand: "Dior", accords: ["citrus", "citrusy", "woody"], top_notes: ["Lemon"], heart_notes: [], base_notes: ["musk", "oud"] };
    const info = { lemon: { bn: "লেবু" }, musk: { bn: "কস্তুরী" } };
    expect(banglaDescription(p, info)).toBe(
      "Dior Sakura। ঘ্রাণের ধরন: লেবুজাতীয় ও কাঠের। শুরুতে পাওয়া যায় লেবু। শেষে ত্বকে থেকে যায় কস্তুরী ও oud।"
    );
    expect(banglaDescription({ ...p, top_notes: [], accords: [] }, info)).toBe("Dior Sakura। মূল নোট কস্তুরী ও oud।");
    expect(banglaDescription({ ...p, top_notes: [], base_notes: [], accords: [] }, info)).toBe("");
    expect(accordBn("Amber")).toBe("অ্যাম্বার");
  });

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
