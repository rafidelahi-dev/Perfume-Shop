import { NextResponse } from "next/server";
import { createPublicSupabase } from "@/lib/queries/perfumes";
import { fetchAllRows } from "@/lib/fetchAllRows";
import { bestDeals, dropSlips, type FinderPerfume, type Offer } from "@/lib/finder";
import { buildMatchIndex, matchPerfume } from "@/lib/shopMatch";
import { OFFER_MAX_AGE_DAYS } from "@/lib/shops";
import { listingOffers, type PricedListing } from "@/lib/market";

// One cached file for every visitor, rebuilt at most every 10 minutes; filtering then happens instantly in the browser.
export const dynamic = "force-static";
export const revalidate = 600;

type Row = {
  id: string; slug: string; name: string; brand: string; gender_lean: string | null; images: string[] | null;
  top_notes: string[] | null; heart_notes: string[] | null; base_notes: string[] | null; accords: string[] | null;
};

export async function GET() {
  const db = createPublicSupabase();
  const since = new Date(Date.now() - OFFER_MAX_AGE_DAYS * 86_400_000).toISOString();
  const [perfumes, listings, shop] = await Promise.all([
    fetchAllRows<Row>((a, b) => db.from("perfumes")
      .select("id, slug, name, brand, gender_lean, images, top_notes, heart_notes, base_notes, accords").order("id").range(a, b)),
    fetchAllRows<PricedListing>((a, b) => db.from("listings")
      .select("brand, perfume_name, type, price, min_price, bottle_size_ml, partial_left_ml, decant_options")
      .eq("is_hidden", false).eq("status", "available").order("id").range(a, b)),
    fetchAllRows<Offer & { perfume_id: string }>((a, b) => db.from("shop_offers")
      .select("perfume_id, size_ml, price, in_stock").in("status", ["auto", "approved"]).eq("in_stock", true)
      .gt("checked_at", since).order("id").range(a, b)),
  ]);

  const offers = new Map<string, Offer[]>();
  const add = (id: string, more: Offer[]) => {
    const list = offers.get(id);
    if (list) list.push(...more);
    else offers.set(id, [...more]);
  };
  for (const o of shop) add(o.perfume_id, [{ size_ml: Number(o.size_ml) || null, price: Number(o.price), in_stock: true }]);

  // Shop feeds only: a seller's own price on our site is theirs to set.
  for (const [id, list] of offers) offers.set(id, dropSlips(list));

  const index = buildMatchIndex(perfumes);
  const onSite = new Set<string>();
  for (const l of listings) {
    const m = matchPerfume(index, `${l.brand ?? ""} ${l.perfume_name ?? ""}`, l.brand ?? "");
    if (m?.sure) { onSite.add(m.perfume.id); add(m.perfume.id, listingOffers(l)); }
  }

  const data: FinderPerfume[] = perfumes.map((p) => ({
    slug: p.slug, name: p.name, brand: p.brand, image: p.images?.[0] ?? null, gender: p.gender_lean,
    top: p.top_notes ?? [], heart: p.heart_notes ?? [], base: p.base_notes ?? [], accords: p.accords ?? [],
    ...bestDeals(offers.get(p.id) ?? []), onSite: onSite.has(p.id),
  }));
  return NextResponse.json(data);
}
