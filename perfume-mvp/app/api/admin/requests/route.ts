import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminAuth";
import { createAdminClient } from "@/lib/supabaseAdmin";
import { listingText, matchListings } from "@/lib/notifyMatch";
import { contactFor, listingLink, loadNotifyData, maskContact, notifyOne } from "@/lib/notifyRun";

export const dynamic = "force-dynamic";

export async function GET() {
  const { response } = await requireAdmin();
  if (response) return response;
  const db = createAdminClient();
  const { data, error } = await db.from("demand_requests")
    .select("id, user_id, email, perfume_id, request_type, created_at, notified_at, notified_via, attempts, last_error, perfumes(name, brand, slug)")
    .order("notified_at", { ascending: false, nullsFirst: true }).order("created_at", { ascending: false }).limit(200);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const { perfumes, listings } = await loadNotifyData(db);
  const match = matchListings(perfumes, listings);
  const users = [...new Set(data.filter((r) => r.user_id && !r.notified_at).map((r) => r.user_id as string))];
  const contacts = new Map(await Promise.all(users.map(async (u) => [u, maskContact(await contactFor(db, u))] as const)));
  const show = (sure: boolean) => (l: (typeof listings)[number]) => ({ id: l.id, title: listingText(l), url: listingLink(l), sure });

  return NextResponse.json({
    requests: data.map(({ email, ...r }) => ({
      ...r,
      contact: r.user_id ? contacts.get(r.user_id) ?? null : maskContact({ phone: null, email }),
      matches: r.notified_at ? [] : [
        ...(match.sureFor(r) as typeof listings).map(show(true)),
        ...(match.possibleFor(r) as typeof listings).map(show(false)),
      ],
    })),
  });
}

// { id, listingId } = message them now about that listing. { id } = mark as handled by hand.
export async function POST(req: Request) {
  const { response } = await requireAdmin();
  if (response) return response;
  const { id, listingId } = await req.json().catch(() => ({}));
  if (typeof id !== "string") return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  try {
    if (typeof listingId === "string") return NextResponse.json({ via: await notifyOne(id, listingId) });
    const { error } = await createAdminClient().from("demand_requests")
      .update({ notified_at: new Date().toISOString(), notified_via: "manual" }).eq("id", id).is("notified_at", null);
    if (error) throw new Error(error.message);
    return NextResponse.json({ via: "manual" });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Could not send." }, { status: 500 });
  }
}
