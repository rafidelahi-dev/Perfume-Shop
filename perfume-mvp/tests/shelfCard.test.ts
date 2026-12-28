import { describe, expect, it } from "vitest";
import { CARD, gridFor, MAX_ON_CARD } from "@/lib/shelfCard";

describe("gridFor", () => {
  it("never makes the card taller than one screen, for any number of perfumes", () => {
    const body = CARD.h - CARD.head - CARD.foot;
    for (let n = 0; n <= 60; n++) {
      const g = gridFor(n);
      expect(g.rowH * g.rows).toBeLessThanOrEqual(body);
      expect(g.cols * g.cellW).toBeLessThanOrEqual(CARD.w);
      expect(g.bottleH).toBeGreaterThan(100);
      expect(g.bottleW).toBeGreaterThan(100);
    }
  });
  it("caps the card at 12 and counts the rest", () => {
    expect(gridFor(40)).toMatchObject({ shown: MAX_ON_CARD, more: 28 });
    expect(gridFor(12).more).toBe(0);
  });
  it("lays small shelves out evenly", () => {
    expect(gridFor(3)).toMatchObject({ cols: 3, rows: 1 });
    expect(gridFor(4)).toMatchObject({ cols: 2, rows: 2 });
    expect(gridFor(5)).toMatchObject({ cols: 3, rows: 2 });
    expect(gridFor(9)).toMatchObject({ cols: 3, rows: 3 });
  });
  it("copes with an empty shelf", () => expect(gridFor(0)).toMatchObject({ shown: 0, rows: 1 }));
});
