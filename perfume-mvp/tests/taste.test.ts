import { describe, expect, it } from "vitest";
import { noteWeights, type FinderPerfume } from "@/lib/finder";
import { addTo, bestMatches, cleanTaste, fitFor, knownPerfumes, removeFrom, starters, styleOf, tasteFromQuery, tasteToQuery, whyLines } from "@/lib/taste";

const mk = (slug: string, notes: string[], accords: string[], extra: Partial<FinderPerfume> = {}): FinderPerfume => ({
  slug, name: slug.toUpperCase(), brand: "B", image: "x.webp", gender: "unisex",
  top: notes.slice(0, 2), heart: notes.slice(2, 4), base: notes.slice(4), accords,
  small: [500, 5], bottle: [4000, 100], inStock: true, onSite: false, ...extra,
});

const sweet = mk("sweet", ["Vanilla", "Caramel", "Amber", "Tonka Bean", "Musk", "Benzoin"], ["vanilla", "sweet", "amber"]);
const sweet2 = mk("sweet2", ["Vanilla", "Caramel", "Praline", "Tonka Bean", "Musk", "Sandalwood"], ["vanilla", "sweet", "warm spicy"]);
const fresh = mk("fresh", ["Lemon", "Bergamot", "Mint", "Sea Salt", "Cedar", "Vetiver"], ["citrus", "aquatic", "fresh"]);
const smoky = mk("smoky", ["Oud", "Smoke", "Leather", "Birch Tar", "Musk", "Incense"], ["oud", "smoky", "leather"]);
const all = [sweet, sweet2, fresh, smoky, mk("sweet3", ["Vanilla", "Honey", "Amber", "Tonka Bean", "Musk", "Benzoin"], ["vanilla", "sweet", "amber"])];
// Filler perfumes with unique notes, so that Oud, Smoke and the like are rare as they are in the real catalogue.
const filler = Array.from({ length: 30 }, (_, i) => mk(`f${i}`, [`n${i}a`, `n${i}b`, `n${i}c`, `n${i}d`, `n${i}e`, `n${i}f`], [`a${i}`]));
const weights = noteWeights([...all, ...filler]);

describe("taste storage shape", () => {
  it("keeps only good slugs, within limits, never both sides", () => {
    const t = cleanTaste({ love: ["a", "A b", "<x>", "a", 5, "b"], hate: ["b", "c"] });
    expect(t).toEqual({ love: ["a", "b"], hate: ["c"] });
    expect(cleanTaste(null)).toEqual({ love: [], hate: [] });
    expect(cleanTaste({ love: Array.from({ length: 20 }, (_, i) => `p${i}`) }).love).toHaveLength(8);
  });
  it("round-trips through a link and ignores junk", () => {
    const t = { love: ["a", "b"], hate: ["c"] };
    expect(tasteFromQuery(tasteToQuery(t))).toEqual(t);
    expect(tasteFromQuery("?love=%3Cscript%3E,ok&hate=")).toEqual({ love: ["ok"], hate: [] });
  });
  it("moves a perfume between sides and removes it", () => {
    let t = addTo({ love: [], hate: [] }, "love", "a");
    t = addTo(t, "hate", "a");
    expect(t).toEqual({ love: [], hate: ["a"] });
    expect(removeFrom(t, "a")).toEqual({ love: [], hate: [] });
  });
});

describe("fitFor", () => {
  it("is null with nothing loved", () => expect(fitFor(sweet, [], [], weights)).toBeNull());
  it("rates a near twin far above an opposite", () => {
    const twin = fitFor(sweet2, [sweet], [], weights)!, opposite = fitFor(fresh, [sweet], [], weights)!;
    expect(twin.pct).toBeGreaterThanOrEqual(55);
    expect(opposite.pct).toBeLessThan(35);
    expect(opposite.band).toBe("low");
    expect(twin.pct).toBeLessThanOrEqual(98);
  });
  it("names what it shares and the closest loved perfume", () => {
    const f = fitFor(sweet2, [fresh, sweet], [], weights)!;
    expect(f.closest.slug).toBe("sweet");
    expect(f.shared).toContain("Vanilla");
  });
  it("lowers the score and warns when it has a note you disliked", () => {
    const plain = fitFor(smoky, [sweet], [], weights)!;
    const warned = fitFor(smoky, [sweet], [mk("h", ["Oud", "Smoke"], ["oud"])], weights)!;
    expect(warned.pct).toBeLessThanOrEqual(plain.pct);
    expect(warned.clash).toEqual(expect.arrayContaining(["Oud"]));
  });
  it("does not blame a note that the loved perfumes also have", () => {
    const f = fitFor(sweet2, [sweet], [mk("h", ["Vanilla", "Smoke"], ["smoky"])], weights)!;
    expect(f.clash).not.toContain("Vanilla");
  });
  it("never blames a note almost every perfume has", () => {
    const f = fitFor(smoky, [sweet], [mk("h", ["Musk", "Smoke"], ["smoky"])], weights)!;
    expect(f.clash).not.toContain("Musk");
    expect(f.clash).toContain("Smoke");
  });
  it("copes with a perfume that has no notes", () => {
    const empty = mk("empty", [], []);
    expect(fitFor(empty, [sweet], [], weights)!.pct).toBe(0);
    expect(whyLines(fitFor(empty, [sweet], [], weights)!, false)).toHaveLength(1);
  });
});

describe("bestMatches", () => {
  it("leaves out what is loved or disliked and sorts best first", () => {
    const r = bestMatches(all, { love: ["sweet"], hate: ["smoky"] }, weights);
    expect(r.map((x) => x.p.slug)).not.toContain("sweet");
    expect(r.map((x) => x.p.slug)).not.toContain("smoky");
    expect(r[0].p.slug).toMatch(/^sweet/);
    expect(r.map((x) => x.fit.pct)).toEqual([...r.map((x) => x.fit.pct)].sort((a, b) => b - a));
  });
  it("is empty for an unknown or empty taste", () => {
    expect(bestMatches(all, { love: [], hate: [] }, weights)).toEqual([]);
    expect(bestMatches(all, { love: ["nope"], hate: [] }, weights)).toEqual([]);
  });
  it("respects budget, stock and gender", () => {
    const pricey = mk("pricey", ["Vanilla", "Caramel", "Amber", "Tonka Bean", "Musk", "Benzoin"], ["vanilla"], { small: [900, 5], bottle: [9000, 100], gender: "very_feminine" });
    const out = mk("out", ["Vanilla", "Caramel", "Amber", "Tonka Bean", "Musk", "Benzoin"], ["vanilla"], { inStock: false, small: null, bottle: null });
    const pool = [sweet, pricey, out];
    const w = noteWeights(pool);
    const base = { love: ["sweet"], hate: [] };
    expect(bestMatches(pool, base, w, { max: 600, gender: "", stock: false, size: "any" }).map((x) => x.p.slug)).toEqual([]);
    expect(bestMatches(pool, base, w, { max: null, gender: "", stock: true, size: "any" }).map((x) => x.p.slug)).toEqual(["pricey"]);
    expect(bestMatches(pool, base, w, { max: null, gender: "men", stock: false, size: "any" }).map((x) => x.p.slug)).toEqual(["out"]); // unisex stays, very feminine goes
  });
});

describe("helpers", () => {
  it("finds the style that runs through loved perfumes", () => {
    const s = styleOf([sweet, sweet2, fresh]);
    expect(s.words[0]).toMatch(/vanilla|sweet/);
    expect(s.words).toHaveLength(3);
    expect(styleOf([])).toEqual({ words: [], seasons: [] });
  });
  it("skips unknown slugs and keeps order", () => {
    expect(knownPerfumes(all, ["fresh", "ghost", "sweet"]).map((p) => p.slug)).toEqual(["fresh", "sweet"]);
  });
  it("offers one starter per brand, only in-stock ones with a picture", () => {
    const pool = [sweet, sweet2, mk("o", ["a", "b", "c", "d", "e", "f"], [], { brand: "Z", inStock: false }), mk("n", ["a", "b"], [], { brand: "Y" })];
    const s = starters(pool);
    expect(s.map((p) => p.brand)).toEqual(["B"]);
  });
  it("speaks Bangla and English", () => {
    const f = fitFor(sweet2, [sweet], [], weights)!;
    expect(whyLines(f, false)[0]).toContain("Shares");
    expect(whyLines(f, true)[0]).toContain("আপনার পছন্দের");
  });
});
