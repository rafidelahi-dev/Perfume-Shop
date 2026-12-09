import { describe, expect, it } from "vitest";
import { decantRowsFromRate, listingMargin, profitFor, roundTo, suggestPrice } from "@/lib/pricing";

describe("pricing", () => {
  it("rounds to a step", () => {
    expect(roundTo(1234, 10)).toBe(1230);
    expect(roundTo(1236, 10)).toBe(1240);
    expect(roundTo(1236, 1)).toBe(1236);
  });
  it("suggests a price from cost + margin", () => {
    expect(suggestPrice(10000, 20, 50)).toBe(12000);
    expect(suggestPrice(0, 20)).toBe(0);
  });
  it("builds decant rows from a per-ml rate, sorted", () => {
    expect(decantRowsFromRate([10, 5], 120, 10)).toEqual([
      { ml: 5, price: 600 },
      { ml: 10, price: 1200 },
    ]);
  });
  it("profit and margin", () => {
    expect(profitFor(12000, { cost_total: 10000, cost_bottle_ml: 100 })).toMatchObject({ profit: 2000, marginPct: 20 });
    expect(profitFor(500, { cost_total: 10000, cost_bottle_ml: 100 }, 5)).toMatchObject({ cost: 500, profit: 0 });
    expect(profitFor(100, null)).toBeNull();
  });
  it("decant margin uses the cheapest per-ml size", () => {
    const m = listingMargin(
      { type: "decant", decant_options: [{ ml: 5, price: 700 }, { ml: 30, price: 3000 }] },
      { cost_total: 10000, cost_bottle_ml: 100 }
    );
    expect(m?.cost).toBe(3000); // 30ml at the cheapest per-ml rate (100/ml)
    expect(m?.profit).toBe(0);
  });
  it("partial prorates cost by ml left", () => {
    const m = listingMargin({ type: "partial", price: 6000, partial_left_ml: 50 }, { cost_total: 10000, cost_bottle_ml: 100 });
    expect(m?.cost).toBe(5000);
    expect(m?.profit).toBe(1000);
  });
});

import { saleProfit } from "@/lib/pricing";
describe("saleProfit", () => {
  const cost = { cost_total: 10000, cost_bottle_ml: 100 };
  it("prorates decant sales by ml and multiplies by qty", () => {
    expect(saleProfit({ price: 900, qty: 2, size_ml: 5 }, undefined, cost)).toEqual({ revenue: 1800, cost: 1000, profit: 800 });
  });
  it("whole bottle uses full cost; partial prorates by ml left", () => {
    expect(saleProfit({ price: 12000, qty: 1, size_ml: null }, { type: "intact" }, cost)?.profit).toBe(2000);
    expect(saleProfit({ price: 6000, qty: 1, size_ml: null }, { type: "partial", partial_left_ml: 50 }, cost)?.profit).toBe(1000);
  });
  it("returns null without cost", () => {
    expect(saleProfit({ price: 100, qty: 1, size_ml: null }, undefined, null)).toBeNull();
  });
});

import { decantCost, lineAmount, wholeCost, recipePrice, type CostRecipe } from "@/lib/pricing";
describe("cost recipe", () => {
  const cost = { cost_total: 3000, cost_bottle_ml: 100 };
  const r: CostRecipe = { waste_pct: 10, margin_type: "pct", margin_value: 15, lines: [{ id: "bottle", name: "Bottle", default: 0, sizes: { "5": 40 } }, { id: "pack", name: "Packaging", default: 10, whole: true }] };
  const noWaste = { ...r, waste_pct: 0 };
  it("costs a decant: liquid + waste + vial + packaging", () => {
    expect(decantCost(r, cost, 5)).toBeCloseTo(215);
    expect(decantCost(noWaste, cost, 5)).toBe(200);
    expect(decantCost(r, cost, 10)).toBeCloseTo(340); // blank vial = 0
    expect(decantCost(r, { cost_total: 3000, cost_bottle_ml: null }, 5)).toBeNull();
  });
  it("a line's size amount beats its default, and a listing override beats both", () => {
    const box = { id: "box", name: "Box", default: 10, sizes: { "15": 18 } };
    expect(lineAmount(box, 5)).toBe(10);
    expect(lineAmount(box, 15)).toBe(18);
    expect(lineAmount(box, 15, { "15": { box: 25 } })).toBe(25);
    expect(decantCost(r, { ...cost, line_overrides: { "5": { bottle: 60 } } }, 5)).toBeCloseTo(235);
    expect(decantCost({ ...r, lines: [] }, cost, 5)).toBeCloseTo(165); // no lines = liquid only
  });
  it("prices from cost with % or fixed margin", () => {
    expect(recipePrice(200, noWaste, 1)).toBe(230);
    expect(recipePrice(215, r, 1)).toBe(247);
    expect(recipePrice(215, r, 10)).toBe(250);
    expect(recipePrice(215, { ...r, margin_type: "fixed", margin_value: 30 }, 1)).toBe(245);
    expect(recipePrice(0, r, 1)).toBe(0);
  });
  it("whole-bottle cost adds packaging only", () => {
    expect(wholeCost(r, { cost_total: 10000, cost_bottle_ml: null })).toBe(10010);
    expect(wholeCost(r, { cost_total: 10000, cost_bottle_ml: 100 }, 50)).toBe(5010);
  });
  it("profit uses the recipe only when given", () => {
    const s = { price: 250, qty: 2, size_ml: 5 };
    const withR = saleProfit(s, undefined, cost, r);
    expect(withR?.revenue).toBe(500);
    expect(withR?.cost).toBeCloseTo(430);
    expect(withR?.profit).toBeCloseTo(70);
    expect(saleProfit(s, undefined, cost)?.cost).toBe(300);
    expect(saleProfit(s, undefined, cost, null)).toEqual(saleProfit(s, undefined, cost));
    expect(profitFor(250, cost, 5, null)).toEqual(profitFor(250, cost, 5));
    expect(listingMargin({ type: "decant", decant_options: [{ ml: 5, price: 250 }] }, cost, r)?.profit).toBeCloseTo(35);
    expect(saleProfit(s, undefined, { cost_total: 3000, cost_bottle_ml: null }, r)).toBeNull();
  });
});
