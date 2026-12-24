import type { Offer } from "./finder";

/** Size in ml -> cheapest price you can buy it for now. */
export type Lows = Record<string, number>;

export function lowsBySize(offers: Offer[]): Lows {
  const lows: Lows = {};
  for (const o of offers) {
    if (!o.in_stock || !o.size_ml || !(o.price > 0)) continue;
    if (!(lows[o.size_ml] <= o.price)) lows[o.size_ml] = o.price;
  }
  return lows;
}

/** Smaller changes are not worth a message. */
const WORTH_TELLING = 0.95;
/** A "drop" below this share of the old price is nearly always a shop's typing mistake or a misread size. */
const BELIEVABLE = 0.3;

export type Drop = { size_ml: number; was: number; now: number };

/** The biggest believable drop among sizes that had a price when the person asked. */
export function findDrop(baseline: Lows, now: Lows): Drop | null {
  let best: Drop | null = null;
  for (const [size, was] of Object.entries(baseline)) {
    const price = now[size];
    if (!price || price > was * WORTH_TELLING || price < was * BELIEVABLE) continue;
    if (!best || price / was < best.now / best.was) best = { size_ml: Number(size), was, now: price };
  }
  return best;
}
