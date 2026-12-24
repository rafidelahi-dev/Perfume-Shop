import { NextResponse } from "next/server";
import { runNotify } from "@/lib/notifyRun";

// Called by pg_cron with `Authorization: Bearer $CRON_SECRET`. `?dry=1` reports matches and sends nothing.
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    return NextResponse.json(await runNotify(new URL(req.url).searchParams.get("dry") === "1"));
  } catch (e) {
    console.error("notify run failed", e);
    return NextResponse.json({ error: "Notify run failed" }, { status: 500 });
  }
}
