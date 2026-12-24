import type { Offer } from "./finder";
import { effectivePrice } from "./listingUtils";

export type PricedListing = {
  brand: string | null; perfume_name: string | null; type: string | null;
  price: number | null; min_price: number | null; bottle_size_ml: number | null; partial_left_ml: number | null;
  decant_options: { ml: number; price: number }[] | null;
};

/** Every size and price a listing sells. */
export function listingOffers(l: PricedListing): Offer[] {
  const type = (l.type ?? "").toLowerCase();
  if (type === "decant" && l.decant_options?.length) {
    return l.decant_options.map((o) => ({ size_ml: Number(o.ml) || null, price: Number(o.price), in_stock: true }));
  }
  const price = effectivePrice(l);
  if (!Number.isFinite(price)) return [];
  return [{ size_ml: Number(type === "partial" ? l.partial_left_ml : l.bottle_size_ml) || null, price, in_stock: true }];
}

export type MarketOffer = Offer & { from: string; url: string | null };
export type SizeMarket = { size_ml: number; low: number; middle: number; high: number; sellers: number; offers: MarketOffer[] };

/** Prices grouped by exact size. Only what can be bought now counts, and each seller once (their cheapest). */
export function marketBySize(offers: MarketOffer[]): SizeMarket[] {
  const sizes = new Map<number, Map<string, MarketOffer>>();
  for (const o of offers) {
    if (!o.in_stock || !o.size_ml || !(o.price > 0)) continue;
    const bySeller = sizes.get(o.size_ml) ?? new Map<string, MarketOffer>();
    const had = bySeller.get(o.from);
    if (!had || o.price < had.price) bySeller.set(o.from, o);
    sizes.set(o.size_ml, bySeller);
  }
  return [...sizes].sort((a, b) => a[0] - b[0]).map(([size_ml, bySeller]) => {
    const list = [...bySeller.values()].sort((a, b) => a.price - b.price);
    const mid = list.length >> 1;
    return {
      size_ml, low: list[0].price, high: list[list.length - 1].price, sellers: list.length, offers: list,
      middle: Math.round(list.length % 2 ? list[mid].price : (list[mid - 1].price + list[mid].price) / 2),
    };
  });
}

/** Where a price sits against the middle of the market. Within 5% counts as the same. */
export function pricePosition(price: number, middle: number): { side: "below" | "same" | "above"; pct: number } {
  const diff = (price - middle) / middle;
  return { side: Math.abs(diff) <= 0.05 ? "same" : diff < 0 ? "below" : "above", pct: Math.round(Math.abs(diff) * 100) };
}
