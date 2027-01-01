import { NextResponse } from "next/server";
import { requireUser } from "@/lib/adminAuth";
import { createAdminClient } from "@/lib/supabaseAdmin";
import { fetchAllRows } from "@/lib/fetchAllRows";
import { listingUrl } from "@/lib/listingUtils";
import { dropSlips } from "@/lib/finder";
import { listingOffers, marketBySize, type MarketOffer, type PricedListing } from "@/lib/market";
import { buildMatchIndex, matchPerfume, type MatchPerfume } from "@/lib/shopMatch";
import { OFFER_MAX_AGE_DAYS, shopName } from "@/lib/shops";

export const dynamic = "force-dynamic";

type Perfume = MatchPerfume & { slug: string };
type Listing = PricedListing & { id: string; user_id: string; profiles: { username: string | null; display_name: string | null } | null };
type ShopRow = { perfume_id: string; shop: string; url: string; size_ml: number | null; price: number };
type Wanted = { perfume_id: string; slug: string; name: string; brand: string; requests: number; viewers: number };
type Stat = { listing_id: string; views: number; visitors: number; contacts: number };

// No query = my listings against the market, plus what buyers look for. ?perfume=<id> = the market of any perfume.
// Only public prices leave this route; other sellers' views and contacts never do.
export async function GET(req: Request) {
  const { user, response } = await requireUser();
  if (response) return response;
  const asked = new URL(req.url).searchParams.get("perfume");
  if (asked && !/^[0-9a-f-]{36}$/i.test(asked)) return NextResponse.json({ error: "Invalid perfume" }, { status: 400 });

  const db = createAdminClient();
  try {
    const [perfumes, listings] = await Promise.all([
      fetchAllRows<Perfume>((a, b) => db.from("perfumes").select("id, slug, name, brand, gender_lean").eq("is_hidden", false).order("id").range(a, b)),
      fetchAllRows<Listing>((a, b) => db.from("listings")
        .select("id, user_id, brand, perfume_name, type, price, min_price, bottle_size_ml, partial_left_ml, decant_options, profiles!inner(username, display_name)")
        .eq("is_hidden", false).eq("status", "available").order("id").range(a, b) as unknown as PromiseLike<{ data: Listing[] | null; error: { message: string } | null }>),
    ]);
    const index = buildMatchIndex(perfumes);
    const nameKey = (brand: string | null, name: string | null) => `${brand ?? ""}|${name ?? ""}`.toLowerCase().replace(/\s+/g, " ").trim();
    const byName = new Map(perfumes.map((p) => [nameKey(p.brand, p.name), p]));
    const matched = listings.map((l) => {
      const exact = byName.get(nameKey(l.brand, l.perfume_name));
      if (exact) return { l, perfume: exact };
      const m = matchPerfume(index, `${l.brand ?? ""} ${l.perfume_name ?? ""}`, l.brand ?? "");
      return { l, perfume: m?.sure ? m.perfume : null };
    });
    const mine = matched.filter((x) => x.l.user_id === user.id);
    const others = matched.filter((x) => x.l.user_id !== user.id);

    const ids = asked ? [asked] : [...new Set(mine.flatMap((x) => (x.perfume ? [x.perfume.id] : [])))];
    const since = new Date(Date.now() - OFFER_MAX_AGE_DAYS * 86_400_000).toISOString();
    const shopRows: ShopRow[] = [];
    // 100 ids at a time keeps the request address short enough.
    for (let i = 0; i < ids.length; i += 100) {
      shopRows.push(...await fetchAllRows<ShopRow>((a, b) => db.from("shop_offers").select("perfume_id, shop, url, size_ml, price")
        .in("perfume_id", ids.slice(i, i + 100)).in("status", ["auto", "approved"]).eq("in_stock", true).gt("checked_at", since).order("id").range(a, b)));
    }
    const marketOf = (id: string) => {
      const offers: MarketOffer[] = [
        ...others.filter((x) => x.perfume?.id === id).flatMap(({ l }) => listingOffers(l).map((o) => ({
          ...o, from: l.profiles?.display_name || l.profiles?.username || "Seller",
          url: l.profiles?.username ? listingUrl(l.profiles.username, l.id) : null,
        }))),
        ...dropSlips(shopRows.filter((r) => r.perfume_id === id).map((r) => ({
          size_ml: Number(r.size_ml) || null, price: Number(r.price), in_stock: true, from: shopName(r.shop), url: r.url,
        }))),
      ];
      return marketBySize(offers);
    };

    if (asked) {
      const p = perfumes.find((x) => x.id === asked);
      if (!p) return NextResponse.json({ error: "Perfume not found" }, { status: 404 });
      return NextResponse.json({ perfume: { slug: p.slug, name: p.name, brand: p.brand }, sizes: marketOf(asked) });
    }

    const [stats, wanted] = await Promise.all([
      db.rpc("listing_stats", { p_user: user.id }), db.rpc("wanted_perfumes"),
    ]);
    if (stats.error ?? wanted.error) throw new Error((stats.error ?? wanted.error)!.message);
    const stat = new Map((stats.data as Stat[]).map((s) => [s.listing_id, s]));
    const listed = new Set(matched.flatMap((x) => (x.perfume ? [x.perfume.id] : [])));

    return NextResponse.json({
      mine: mine.map(({ l, perfume }) => {
        const market = perfume ? marketOf(perfume.id) : [];
        const s = stat.get(l.id);
        return {
          id: l.id, title: `${l.brand ?? ""} ${l.perfume_name ?? ""}`.trim(), type: l.type,
          url: l.profiles?.username ? listingUrl(l.profiles.username, l.id) : null, known: !!perfume,
          views: Number(s?.views ?? 0), visitors: Number(s?.visitors ?? 0), contacts: Number(s?.contacts ?? 0),
          sizes: listingOffers(l).map((o) => ({ size_ml: o.size_ml, price: o.price, market: market.find((m) => m.size_ml === o.size_ml) ?? null })),
        };
      }),
      wanted: (wanted.data as Wanted[]).filter((w) => !listed.has(w.perfume_id)).slice(0, 20)
        .map((w) => ({ ...w, requests: Number(w.requests), viewers: Number(w.viewers) })),
    });
  } catch (e) {
    console.error("[market]", e);
    return NextResponse.json({ error: "Could not load the market prices." }, { status: 500 });
  }
}
