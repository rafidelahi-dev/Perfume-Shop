import { NextResponse } from "next/server";
import { previewNudges, sendNudges } from "@/lib/sellerNudgeRun";

// Cron/automation entry point. DRY RUN unless the body is {"send": true}.
// Auth is the same as the weekly digest: Authorization: Bearer $CRON_SECRET.
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = (await req.json().catch(() => ({}))) as { send?: boolean };
  if (body.send !== true) {
    const t = await previewNudges();
    return NextResponse.json({ dryRun: true, wouldSend: t.length, targets: t.map((x) => ({ id: x.profile.id, kind: x.kind })) });
  }
  try {
    return NextResponse.json(await sendNudges());
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Failed" }, { status: 500 });
  }
}
