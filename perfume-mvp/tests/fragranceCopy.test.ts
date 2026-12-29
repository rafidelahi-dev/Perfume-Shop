import { describe, expect, it } from "vitest";
import { accordBn } from "@/lib/accordsBn";
import { banglaDescription, decantAnswer, fragranceFaq, metaDescription, priceFacts, publicDescription } from "@/lib/fragranceCopy";

const offer = (shop: string, size_ml: number | null, price: number, in_stock = true, checked_at = "2026-12-29T06:00:00Z") =>
  ({ shop, size_ml, price, in_stock, checked_at, url: "", title: "", image_url: null });

describe("fragranceCopy", () => {
  it("takes price facts only from what can be bought now", () => {
    const offers = [offer("a", 5, 120), offer("b", 5, 100, true, "2026-12-24T06:00:00Z"), offer("b", 100, 3200), offer("c", 2, 10, false)];
    expect(priceFacts([{ price: NaN, size: null, type: "intact" }, { price: 900, size: 30, type: "decant" }], offers)).toEqual({
      low: { price: 100, size: 5 }, high: 3200, count: 4, shops: 2, own: 1, checked: "2026-12-24T06:00:00Z",
      sizes: [{ size: 5, price: 100 }, { size: 30, price: 900 }, { size: 100, price: 3200 }],
    });
    expect(priceFacts([], [offer("c", 2, 10, false)])).toBeNull();
  });

  it("answers the questions people search, and never claims stock that is not there", () => {
    const p = { name: "Hawas", brand: "Rasasi", accords: ["fresh"], top_notes: ["apple"], heart_notes: [], base_notes: ["musk"] };
    const ask = (own: Parameters<typeof fragranceFaq>[1], offers: Parameters<typeof fragranceFaq>[2]) =>
      Object.fromEntries(fragranceFaq(p, own, offers, "bn", null).map(({ q, a }) => [q.en, a.en]));
    const live = ask([], [offer("a", 5, 100), offer("b", 100, 3200)]);
    expect(live["What is the price of Rasasi Hawas in Bangladesh?"]).toBe(
      "Rasasi Hawas price in Bangladesh starts from ৳100 for 5 ml, based on 2 shops (shop prices checked on 29 Dec 2026 or later). Lowest price by size: 5 ml ৳100, 100 ml ৳3,200. Prices change, so confirm with the seller before you buy."
    );
    expect(live["Is Rasasi Hawas available in Bangladesh?"]).toBe("Yes. Rasasi Hawas is in stock at 2 shops we check.");
    expect(live["Can I buy a decant or small size of Rasasi Hawas?"]).toBe("Yes. Shops we check have it in 5 ml.");
    expect(live["What does Rasasi Hawas smell like?"]).toBe("Rasasi Hawas smells fresh, with top notes of apple and base notes of musk.");
    const soldOut = ask([], [offer("a", 5, 100, false)]);
    expect(Object.keys(soldOut)[0]).toBe("Is Rasasi Hawas available in Bangladesh?");
    expect(soldOut["Is Rasasi Hawas available in Bangladesh?"]).toMatch(/out of stock/);
    expect(ask([], [])["Is Rasasi Hawas available in Bangladesh?"]).toMatch(/^We have not found/);
  });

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
    expect(metaDescription(p, null)).toBe(
      "Jaguar Vision in Bangladesh: fruity, sweet and woody scent with pineapple, cardamom and red apple. See full notes or request it from sellers."
    );
    const price = priceFacts([], [offer("a", 5, 100), offer("b", 100, 3200)]);
    expect(metaDescription(p, price)).toMatch(/^From ৳100 \(5 ml\) in Bangladesh, 2 shops compared\. Jaguar Vision: fruity/);
    const written = { ...p, meta_description: "Rasasi X: fresh scent. Compare prices, reviews and sellers in Bangladesh." };
    expect(metaDescription(written, null)).toBe("Rasasi X: fresh scent. See notes or request it in Bangladesh.");
    expect(metaDescription({ ...p, meta_description: "My own text." }, null)).toBe("My own text.");
    expect(metaDescription({ ...p, meta_description: null, accords: [], top_notes: [], heart_notes: [], base_notes: [] }, null)).toMatch(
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
