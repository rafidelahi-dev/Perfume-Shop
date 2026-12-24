import { NextResponse } from "next/server";
import { refreshShop } from "@/lib/shopPricesRun";
import { SHOPS } from "@/lib/shops";

// Called by pg_cron once a night per shop with `Authorization: Bearer $CRON_SECRET`.
export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const shop = new URL(req.url).searchParams.get("shop") ?? "";
  if (!Object.hasOwn(SHOPS, shop)) return NextResponse.json({ error: "Unknown shop" }, { status: 400 });
  try {
    return NextResponse.json(await refreshShop(shop));
  } catch (e) {
    const error = e instanceof Error ? e.message : "Failed";
    console.error("shop prices failed", shop, error);
    return NextResponse.json({ error }, { status: 502 });
  }
}
