import { cache } from "react";
import type { ShopOffer } from "@/components/perfume/WhereToBuy";
import { dropSlips } from "@/lib/finder";
import { OFFER_MAX_AGE_DAYS } from "@/lib/shops";
import { createPublicSupabase } from "@/lib/queries/perfumes";

/** One row per shop and size (its cheapest), in stock first, then small to large, then cheapest. */
export function tidyOffers(rows: ShopOffer[]): ShopOffer[] {
  const sorted = [...rows].sort((a, b) =>
    Number(b.in_stock) - Number(a.in_stock) || (a.size_ml ?? 1e4) - (b.size_ml ?? 1e4) || a.price - b.price);
  const seen = new Set<string>();
  return sorted.filter((o) => {
    const k = `${o.shop}:${o.size_ml}`;
    return !seen.has(k) && !!seen.add(k);
  });
}

/** `from` is the offer a shop card shows: its cheapest one in stock, or its cheapest if nothing is. */
export type ShopGroup = { shop: string; offers: (ShopOffer & { lowest: boolean })[]; from: ShopOffer };

/**
 * One entry per shop holding all its sizes. Shops with stock come first, then the lowest starting price.
 * `lowest` marks the cheapest price for a size that at least two shops have in stock.
 */
export function groupByShop(offers: ShopOffer[]): ShopGroup[] {
  const bySize = new Map<number, number[]>();
  for (const o of offers) if (o.in_stock && o.size_ml) bySize.set(o.size_ml, [...(bySize.get(o.size_ml) ?? []), o.price]);
  const groups = new Map<string, ShopGroup>();
  for (const o of tidyOffers(offers)) {
    const prices = (o.in_stock && o.size_ml && bySize.get(o.size_ml)) || [];
    const g = groups.get(o.shop) ?? { shop: o.shop, offers: [], from: o };
    g.offers.push({ ...o, lowest: prices.length > 1 && o.price === Math.min(...prices) });
    if (o.in_stock === g.from.in_stock && o.price < g.from.price) g.from = o;
    groups.set(o.shop, g);
  }
  return [...groups.values()].sort((a, b) =>
    Number(b.from.in_stock) - Number(a.from.in_stock) || a.from.price - b.from.price);
}

/** cache(): the page and its metadata both ask, one lookup per render. */
export const fetchShopOffers = cache(async (perfumeId: string): Promise<ShopOffer[]> => {
  const { data, error } = await createPublicSupabase()
    .from("shop_offers").select("shop, url, title, size_ml, price, in_stock, checked_at, image_url")
    .eq("perfume_id", perfumeId).in("status", ["auto", "approved"])
    .gt("checked_at", new Date(Date.now() - OFFER_MAX_AGE_DAYS * 86_400_000).toISOString())
    .limit(500);
  // Extra information: a failure here must not take the whole perfume page down.
  if (error) { console.error("[shop_offers]", error.message); return []; }
  return tidyOffers(dropSlips(data.map((o) => ({ ...o, price: Number(o.price), size_ml: o.size_ml === null ? null : Number(o.size_ml) }))));
});
