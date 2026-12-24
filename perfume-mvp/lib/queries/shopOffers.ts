import type { ShopOffer } from "@/components/perfume/WhereToBuy";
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

export async function fetchShopOffers(perfumeId: string): Promise<ShopOffer[]> {
  const { data, error } = await createPublicSupabase()
    .from("shop_offers").select("shop, url, title, size_ml, price, in_stock, checked_at")
    .eq("perfume_id", perfumeId).in("status", ["auto", "approved"])
    .gt("checked_at", new Date(Date.now() - OFFER_MAX_AGE_DAYS * 86_400_000).toISOString())
    .limit(500);
  // Extra information: a failure here must not take the whole perfume page down.
  if (error) { console.error("[shop_offers]", error.message); return []; }
  return tidyOffers(data.map((o) => ({ ...o, price: Number(o.price), size_ml: o.size_ml === null ? null : Number(o.size_ml) })));
}
