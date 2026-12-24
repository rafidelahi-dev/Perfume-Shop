import { NextResponse } from "next/server";
import { requireUser } from "@/lib/adminAuth";
import { createAdminClient } from "@/lib/supabaseAdmin";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/rateLimit";
import { contactFor, maskContact } from "@/lib/notifyRun";
import { guestEmail } from "@/lib/notifyMatch";
import { baselineFor } from "@/lib/priceDropRun";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const HOUR = 60 * 60 * 1000;

// "Notify Me" / "Request a Decant" / price drop ("price") on a perfume page ({ perfumeId, type }), or on an empty search ({ query }).
// Signed in: we use the contacts on the account. Guests leave an email and never a phone number: each SMS costs money.
export async function POST(req: Request) {
  const { user, response } = await requireUser();
  const body = (await req.json().catch(() => null)) ?? {};
  if (!user && body.email === undefined) return response;

  const { perfumeId, type } = body;
  const query = typeof body.query === "string" ? body.query.trim().slice(0, 80) : "";
  const forPerfume = typeof perfumeId === "string" && UUID.test(perfumeId) && (type === "notify" || type === "decant" || type === "price");
  if (!forPerfume && query.length < 2) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  const db = createAdminClient();
  let who: { user_id: string } | { email: string };
  let contact: { via: "sms" | "email"; to: string } | null;
  if (user) {
    if (!(await rateLimit(`demand:${user.id}`, 30, HOUR))) return tooManyRequests();
    contact = maskContact(await contactFor(db, user.id));
    if (!contact) {
      return NextResponse.json({ error: "Verify your phone number or email in your profile first, so we can reach you." }, { status: 409 });
    }
    who = { user_id: user.id };
  } else {
    const email = guestEmail(body.email);
    if (!email) return NextResponse.json({ error: "That email address does not look right." }, { status: 400 });
    // Per visitor, and per address so nobody can sign a stranger up for a pile of messages.
    if (!(await rateLimit(`demand-ip:${clientIp(req)}`, 20, HOUR)) || !(await rateLimit(`demand-mail:${email}`, 10, 24 * HOUR))) return tooManyRequests();
    contact = { via: "email", to: email };
    who = { email };
  }

  let baseline = null;
  if (forPerfume && type === "price") {
    try {
      baseline = await baselineFor(perfumeId, user?.id ?? null);
    } catch (e) {
      console.error("price baseline failed", e);
      return NextResponse.json({ error: "Could not save your request." }, { status: 500 });
    }
    if (!baseline) return NextResponse.json({ error: "That perfume was not found." }, { status: 404 });
  }

  const { error } = baseline
    ? await db.from("price_alerts").insert({ perfume_id: perfumeId, baseline, ...who })
    : forPerfume
    ? await db.from("demand_requests").insert({ perfume_id: perfumeId, request_type: type, ...who })
    : user
      // One row per search and account, so asking again after being told must reopen it.
      ? await db.from("perfume_alerts").upsert(
          { query, user_id: user.id, created_at: new Date().toISOString(), notified_at: null, attempts: 0 }, { onConflict: "user_id,query" })
      : await db.from("perfume_alerts").insert({ query, ...who });
  // 23505 = this person already has the same request open, which is what they wanted.
  if (error && error.code !== "23505") {
    console.error("demand insert failed", error.message);
    return NextResponse.json({ error: "Could not save your request." }, { status: 500 });
  }
  return NextResponse.json(contact);
}
