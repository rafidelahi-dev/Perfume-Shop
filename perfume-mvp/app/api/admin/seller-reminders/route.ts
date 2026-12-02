import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminAuth";
import { KIND_LABEL, previewNudges, sendNudges } from "@/lib/sellerNudgeRun";

export const dynamic = "force-dynamic";

// GET = who would get a reminder (sends nothing). POST = send them.
export async function GET() {
  const { response } = await requireAdmin();
  if (response) return response;
  const t = await previewNudges();
  return NextResponse.json({
    people: t.map((x) => ({
      id: x.profile.id,
      name: x.profile.display_name || x.profile.email?.split("@")[0] || "Seller",
      email: x.profile.email ?? "",
      reason: KIND_LABEL[x.kind],
    })),
  });
}

export async function POST(req: Request) {
  const { response } = await requireAdmin();
  if (response) return response;
  try {
    const body = await req.json().catch(() => ({}));
    const ids = Array.isArray(body.ids) ? body.ids.filter((x: unknown): x is string => typeof x === "string") : undefined;
    return NextResponse.json(await sendNudges(ids));
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Could not send." }, { status: 500 });
  }
}
