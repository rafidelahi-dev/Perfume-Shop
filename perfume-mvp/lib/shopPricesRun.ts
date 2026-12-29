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
  const { feed } = SHOPS[shop];
  if (feed === "pages") return refreshPages(shop);
  const db = createAdminClient();
  const startedAt = new Date().toISOString();
  const [items, perfumes, before] = await Promise.all([
    fetchShopFeed(shop, feed),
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

type Offer = { id: string; url: string };

/**
 * For a shop that refuses its bulk feed: re-reads known product pages, oldest first, for as long as one request allows.
 * The cron calls this repeatedly; a call with nothing older than 20 hours does nothing.
 * shortcut: never finds newly launched products, crawl and match again for those.
 */
async function refreshPages(shop: string) {
  const db = createAdminClient();
  const stop = Date.now() + 240_000;
  const { data, error } = await db.from("shop_offers").select("id, url").eq("shop", shop).neq("status", "rejected")
    .lt("checked_at", new Date(Date.now() - 20 * 3_600_000).toISOString()).order("checked_at").limit(600);
  if (error) throw new Error(error.message);
  let saved = 0, removed = 0;
  for (const [page, offers] of Map.groupBy(data as Offer[], (o) => o.url.split("?")[0])) {
    if (Date.now() > stop) break;
    const res = await fetch(`${page}.js`, { headers: { "User-Agent": "CatalogueCheck/1.0" }, cache: "no-store", signal: AbortSignal.timeout(30_000) });
    // Told to slow down or broken: end here, the next call carries on.
    if (!res.ok && res.status !== 404) throw new Error(`${shop} answered ${res.status} after ${saved} prices`);
    const variants: { id: number; price: number; available: boolean }[] = res.ok ? (await res.json()).variants : [];
    for (const o of offers) {
      const id = new URL(o.url).searchParams.get("variant");
      const v = id ? variants.find((x) => String(x.id) === id) : variants[0];
      const row = db.from("shop_offers");
      // .js prices are in paisa
      const result = v && v.price > 0
        ? await row.update({ price: v.price / 100, in_stock: v.available, checked_at: new Date().toISOString() }).eq("id", o.id)
        : await row.delete().eq("id", o.id);
      if (result.error) throw new Error(result.error.message);
      if (v && v.price > 0) saved++; else removed++;
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  return { shop, saved, removed };
}
