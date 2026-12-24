import "server-only";
import { createAdminClient } from "./supabaseAdmin";
import { fetchAllRows } from "./fetchAllRows";
import { fetchShopFeed } from "./shopFeed";
import { buildMatchIndex, matchPerfume, type MatchPerfume } from "./shopMatch";
import { SHOPS } from "./shops";

/** A full bottle under ৳7 per ml is a shop typo or a body spray, so an admin looks first. */
const oddPrice = (i: { size_ml: number | null; price: number }) => !!i.size_ml && i.size_ml >= 50 && i.price / i.size_ml < 7;

type Kept = { perfume_id: string; product_key: string; status: string; url: string };

/** Reads one shop, matches it to the catalogue and replaces that shop's prices. Admin decisions survive. */
export async function refreshShop(shop: string) {
  const db = createAdminClient();
  const startedAt = new Date().toISOString();
  const [items, perfumes, before] = await Promise.all([
    fetchShopFeed(shop, SHOPS[shop].feed),
    fetchAllRows<MatchPerfume>((a, b) => db.from("perfumes").select("id, name, brand, gender_lean").eq("is_hidden", false).order("id").range(a, b)),
    fetchAllRows<Kept>((a, b) => db.from("shop_offers").select("perfume_id, product_key, status, url").eq("shop", shop).order("id").range(a, b)),
  ]);
  const decided = new Map(before.filter((r) => r.status === "approved" || r.status === "rejected").map((r) => [r.product_key, r]));
  const index = buildMatchIndex(perfumes);

  const rows = items.flatMap((i) => {
    const m = matchPerfume(index, i.title, i.brand);
    const d = decided.get(i.product_key);
    const keep = d && (d.status === "approved" || d.perfume_id === m?.perfume.id) ? d : null;
    if (!m && !keep) return [];
    const { brand: _brand, ...offer } = i;
    return [{
      ...offer, shop, checked_at: new Date().toISOString(),
      perfume_id: keep?.perfume_id ?? m!.perfume.id,
      status: keep?.status ?? (m!.sure && !oddPrice(i) ? "auto" : "review"),
    }];
  });
  // A shop that suddenly shows less than half its products is broken or changed; keep yesterday's prices.
  if (rows.length < before.filter((r) => r.status !== "rejected").length / 2 || rows.length === 0) {
    throw new Error(`${shop}: only ${rows.length} products matched, had ${before.length}`);
  }
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await db.from("shop_offers").upsert(rows.slice(i, i + 500), { onConflict: "shop,url" });
    if (error) throw new Error(error.message);
  }
  const { error } = await db.from("shop_offers").delete().eq("shop", shop).neq("status", "rejected").lt("checked_at", startedAt);
  if (error) throw new Error(error.message);
  return { shop, products: items.length, saved: rows.length, review: rows.filter((r) => r.status === "review").length };
}
