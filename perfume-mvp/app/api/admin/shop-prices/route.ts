import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminAuth";
import { createAdminClient } from "@/lib/supabaseAdmin";
import { fetchAllRows } from "@/lib/fetchAllRows";
import { SHOPS, shopName } from "@/lib/shops";

export const dynamic = "force-dynamic";

type Row = { shop: string; product_key: string; url: string; title: string; perfumes: { name: string; brand: string; slug: string } | null };

// GET = products we are not sure about, one line per product. ?slug= lists what a perfume page shows, to undo a wrong match.
export async function GET(req: Request) {
  const { response } = await requireAdmin();
  if (response) return response;
  const db = createAdminClient();
  const slug = new URL(req.url).searchParams.get("slug")?.trim();
  try {
    const [rows, health] = await Promise.all([
      fetchAllRows<Row>((a, b) => {
        const q = db.from("shop_offers").select("shop, product_key, url, title, perfumes!inner(name, brand, slug)");
        return (slug ? q.eq("perfumes.slug", slug).in("status", ["auto", "approved"]) : q.eq("status", "review"))
          .order("title").order("id").range(a, b) as unknown as PromiseLike<{ data: Row[] | null; error: { message: string } | null }>;
      }),
      Promise.all(Object.keys(SHOPS).map(async (shop) => {
        const { data, count } = await db.from("shop_offers").select("checked_at", { count: "exact" })
          .eq("shop", shop).in("status", ["auto", "approved"]).order("checked_at", { ascending: false }).limit(1);
        return { shop: shopName(shop), prices: count ?? 0, last: data?.[0]?.checked_at ?? null };
      })),
    ]);
    const products = [...new Map(rows.map((r) => [`${r.shop}:${r.product_key}`, { ...r, shopName: shopName(r.shop) }])).values()];
    return NextResponse.json({ products, health });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Could not load" }, { status: 500 });
  }
}

// The decision covers every size of that product and is kept on every nightly refresh.
export async function POST(req: Request) {
  const { response } = await requireAdmin();
  if (response) return response;
  const { shop, product_key, status } = await req.json().catch(() => ({}));
  if (typeof shop !== "string" || typeof product_key !== "string" || (status !== "approved" && status !== "rejected")) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const { error } = await createAdminClient().from("shop_offers").update({ status }).eq("shop", shop).eq("product_key", product_key);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
