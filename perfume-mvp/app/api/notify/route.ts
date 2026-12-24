import { NextResponse } from "next/server";
import { runNotify } from "@/lib/notifyRun";
import { runPriceDrops } from "@/lib/priceDropRun";

// Called by pg_cron with `Authorization: Bearer $CRON_SECRET`. `?job=prices` = price-drop alerts. `?dry=1` reports matches and sends nothing.
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const params = new URL(req.url).searchParams;
    const run = params.get("job") === "prices" ? runPriceDrops : runNotify;
    return NextResponse.json(await run(params.get("dry") === "1"));
  } catch (e) {
    console.error("notify run failed", e);
    return NextResponse.json({ error: "Notify run failed" }, { status: 500 });
  }
}
