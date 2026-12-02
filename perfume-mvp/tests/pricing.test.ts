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
