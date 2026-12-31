import { NextResponse } from "next/server";
import { Resend } from "resend";
import { requireUser } from "@/lib/adminAuth";
import { createAdminClient } from "@/lib/supabaseAdmin";
import { rateLimit, tooManyRequests } from "@/lib/rateLimit";

// A buyer's private note on a sell post: lands in the seller's notifications, plus one email a day.
const DAY = 24 * 60 * 60 * 1000;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export async function POST(req: Request) {
  const { user, response } = await requireUser();
  if (response) return response;
  const body = (await req.json().catch(() => null)) ?? {};
  const listingId = body.listingId;
  const note = typeof body.note === "string" ? body.note.trim().slice(0, 300) : "";
  if (typeof listingId !== "string" || !UUID.test(listingId) || !note) return NextResponse.json({ error: "Write a short note first." }, { status: 400 });

  const db = createAdminClient();
  const { data: listing } = await db.from("listings").select("user_id, brand, perfume_name").eq("id", listingId).eq("is_hidden", false).maybeSingle();
  if (!listing) return NextResponse.json({ error: "That post was not found." }, { status: 404 });
  const sellerId = listing.user_id as string;
  if (sellerId === user.id) return NextResponse.json({ error: "This is your own post." }, { status: 400 });

  if (!(await rateLimit(`note:${user.id}`, 20, DAY)) || !(await rateLimit(`note:${user.id}:${sellerId}`, 3, DAY))) {
    return tooManyRequests("You have sent enough notes for today.");
  }

  const { data: people } = await db.from("profiles").select("id, username, email").in("id", [user.id, sellerId]);
  const seller = people?.find((p) => p.id === sellerId);
  const from = people?.find((p) => p.id === user.id)?.username ?? "A buyer";
  const perfume = `${listing.brand ?? ""} ${listing.perfume_name ?? ""}`.trim();
  const href = seller?.username ? `/perfumes/${seller.username}/${listingId}` : "/dashboard/listings";

  const { error } = await db.from("notifications").insert({ user_id: sellerId, kind: "note", body: `${from} on ${perfume}: ${note}`.slice(0, 500), href });
  if (error) {
    console.error("note to seller failed", error.message);
    return NextResponse.json({ error: "Could not send your note. Try again later." }, { status: 500 });
  }

  if (seller?.email && process.env.RESEND_API_KEY && (await rateLimit(`note-mail:${sellerId}`, 1, DAY))) {
    const { error: mailError } = await new Resend(process.env.RESEND_API_KEY).emails.send({
      from: "Cloud PerfumeBD <no-reply@cloudperfumebd.com>",
      to: [seller.email],
      subject: "A buyer left you a note",
      html: `<div style="font-family:Georgia,serif;max-width:560px;margin:auto;color:#1a1a1a">
<h2>A buyer left you a note</h2>
<p style="line-height:1.6"><strong>${esc(from)}</strong> about ${esc(perfume)}:<br>${esc(note)}</p>
<p style="margin:28px 0"><a href="https://www.cloudperfumebd.com/dashboard/notifications" style="background:#1a1a1a;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none">Open notifications</a></p></div>`,
    });
    if (mailError) console.error("note email failed", sellerId, mailError);
  }
  return NextResponse.json({ ok: true });
}
