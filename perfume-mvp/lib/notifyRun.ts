import "server-only";
import { Resend } from "resend";
import { createAdminClient } from "./supabaseAdmin";
import { fetchAllRows } from "./fetchAllRows";
import { alertFits, listingText, matchListings, type NotifyListing } from "./notifyMatch";
import { normalizeBdPhone, sendSms } from "./sms";

export const SITE = "https://www.cloudperfumebd.com";
const FROM = "Cloud PerfumeBD <no-reply@cloudperfumebd.com>";
export const MAX_ATTEMPTS = 5;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

type Db = ReturnType<typeof createAdminClient>;
type Perfume = { id: string; slug: string; name: string; brand: string; gender_lean: string | null };
type Listing = NotifyListing & { profiles: { username: string | null } | null };
export type Contact = { phone: string | null; email: string | null };

/** Where we may reach someone: a phone they verified, and an email they confirmed. Never an unverified one. */
export async function contactFor(db: Db, userId: string): Promise<Contact> {
  const [{ data: profile }, { data: auth }] = await Promise.all([
    db.from("profiles").select("contact_number, phone_verified").eq("id", userId).maybeSingle(),
    db.auth.admin.getUserById(userId),
  ]);
  const user = auth?.user;
  const phone =
    (profile?.phone_verified ? normalizeBdPhone(profile.contact_number) : null) ??
    (user?.phone_confirmed_at ? normalizeBdPhone(user.phone) : null);
  return { phone, email: user?.email && user.email_confirmed_at ? user.email : null };
}

export const maskContact = (c: Contact) =>
  c.phone
    ? { via: "sms" as const, to: `${c.phone.slice(0, 6)}•••••${c.phone.slice(-3)}` }
    : c.email
      ? { via: "email" as const, to: c.email.replace(/^(.{2}).*(@.*)$/, "$1•••$2") }
      : null;

type Who = { user_id: string | null; email: string | null };
/** An account uses its verified contacts. A guest only ever gets the email they typed, never an SMS. */
export const contactOf = async (db: Db, who: Who): Promise<Contact> =>
  who.user_id ? contactFor(db, who.user_id) : { phone: null, email: who.email };

/** sms: the middle of the text message, between the perfume and the link. */
export type Message = { title: string; url: string; sms: string; subject: string; heading: string; text: string; button: string; askedFor: string };

const listedMessage = (title: string, listing: { id: string; profiles: { username: string | null } | null }): Message => ({
  title, url: listingLink(listing),
  sms: "is now listed",
  subject: `${title} is now listed`,
  heading: `${title} is here`,
  text: "You asked us to tell you when a seller lists it. Someone just did.",
  button: "See the listing",
  askedFor: "Notify Me",
});

/** Phone first; if the SMS is refused, the confirmed email gets it instead. Throws when nothing went out. */
async function tell(db: Db, who: Who, m: Message): Promise<"sms" | "email"> {
  const c = await contactOf(db, who);
  let smsError = "";
  if (c.phone) {
    // Plain letters only: one accented character would turn the SMS into the short, dearer kind.
    const plain = m.title.normalize("NFD").replace(/[^\x20-\x7e]/g, "").slice(0, 60);
    try {
      await sendSms(c.phone, `Cloud PerfumeBD: ${plain} ${m.sms}. See it: ${m.url}`);
      return "sms";
    } catch (e) {
      smsError = e instanceof Error ? e.message : "SMS failed";
    }
  }
  if (!c.email) throw new Error(smsError || "No verified phone or email");
  if (!process.env.RESEND_API_KEY) throw new Error("Email service is not set up.");
  const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
    from: FROM,
    to: [c.email],
    subject: m.subject,
    html: `<div style="font-family:Georgia,serif;max-width:560px;margin:auto;color:#1a1a1a">
<h2>${esc(m.heading)}</h2><p style="line-height:1.6">${esc(m.text)}</p>
<p style="margin:28px 0"><a href="${m.url}" style="background:#1a1a1a;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none">${esc(m.button)}</a></p>
<p style="font-size:12px;color:#999;margin-top:32px">You get this one email because this address was entered for ${m.askedFor} on Cloud PerfumeBD. If that was not you, ignore it: nothing more will be sent for this request.</p></div>`,
  });
  if (error) throw new Error(`Email refused: ${error.message}`);
  return "email";
}

export async function loadNotifyData(db: Db) {
  const [perfumes, listings] = await Promise.all([
    fetchAllRows<Perfume>((a, b) => db.from("perfumes").select("id, slug, name, brand, gender_lean").order("id").range(a, b)),
    fetchAllRows<Listing>((a, b) =>
      db.from("listings")
        .select("id, user_id, brand, perfume_name, type, decant_options, created_at, profiles!inner(username)")
        .eq("is_hidden", false).eq("status", "available")
        .order("created_at", { ascending: false }).order("id").range(a, b) as unknown as PromiseLike<{ data: Listing[] | null; error: { message: string } | null }>),
  ]);
  return { perfumes, listings: listings.filter((l) => l.profiles?.username) };
}

export const listingLink = (l: { id: string; profiles: { username: string | null } | null }) =>
  `${SITE}/perfumes/${encodeURIComponent(l.profiles?.username ?? "")}/${l.id}`;

/** Claims the rows first, so two runs at once can never message the same person twice. */
export async function deliver(
  db: Db, table: "demand_requests" | "perfume_alerts" | "price_alerts", ids: string[], who: Who, m: Message, listingId?: string,
) {
  const keepsLog = table !== "perfume_alerts";
  const { data: claimed, error } = await db.from(table)
    .update({ notified_at: new Date().toISOString() })
    .in("id", ids).is("notified_at", null).select("id, attempts");
  if (error) throw new Error(error.message);
  if (!claimed?.length) return null;
  const mine = claimed.map((r) => r.id as string);
  try {
    const via = await tell(db, who, m);
    if (keepsLog) {
      await db.from(table).update({ notified_via: via, last_error: null, ...(listingId && { listing_id: listingId }) }).in("id", mine);
    }
    return via;
  } catch (e) {
    const last_error = (e instanceof Error ? e.message : "Unknown error").slice(0, 200);
    await Promise.all(claimed.map((r) =>
      db.from(table)
        .update({ notified_at: null, attempts: (r.attempts ?? 0) + 1, ...(keepsLog && { last_error }) })
        .eq("id", r.id)));
    console.error("notify failed", table, mine, last_error);
    throw new Error(last_error);
  }
}

/** Tells everyone whose perfume is now listed. dry = report what would be sent, send nothing. */
export async function runNotify(dry = false) {
  const db = createAdminClient();
  const [requests, alerts] = await Promise.all([
    db.from("demand_requests").select("id, user_id, email, perfume_id, request_type")
      .is("notified_at", null).or("user_id.not.is.null,email.not.is.null").lt("attempts", MAX_ATTEMPTS).order("created_at").limit(500),
    db.from("perfume_alerts").select("id, user_id, email, query, created_at")
      .is("notified_at", null).lt("attempts", MAX_ATTEMPTS).order("created_at").limit(500),
  ]);
  if (requests.error || alerts.error) throw new Error((requests.error ?? alerts.error)!.message);
  if (!requests.data.length && !alerts.data.length) return { matched: 0, sent: 0, failed: 0 };

  const { perfumes, listings } = await loadNotifyData(db);
  const match = matchListings(perfumes, listings);
  const byId = new Map(perfumes.map((p) => [p.id, p]));

  // Same person, same perfume, same listing (asked for both "notify" and "decant") = one message.
  const jobs = new Map<string, { table: "demand_requests" | "perfume_alerts"; ids: string[]; who: Who; title: string; listing: Listing }>();
  for (const r of requests.data) {
    const p = byId.get(r.perfume_id);
    const listing = match.sureFor(r)[0] as Listing | undefined;
    if (!p || !listing) continue;
    const key = `${r.user_id ?? r.email}:${listing.id}`;
    const job = jobs.get(key);
    if (job) job.ids.push(r.id);
    else jobs.set(key, { table: "demand_requests", ids: [r.id], who: r, title: `${p.brand} ${p.name}`, listing });
  }
  for (const a of alerts.data) {
    const listing = listings.find((l) => alertFits(a, l));
    if (listing) jobs.set(`alert:${a.id}`, { table: "perfume_alerts", ids: [a.id], who: a, title: listingText(listing), listing });
  }
  if (dry) return { matched: jobs.size, sent: 0, failed: 0, would: [...jobs.values()].map((j) => ({ title: j.title, listing: j.listing.id })) };

  let sent = 0, failed = 0;
  for (const j of jobs.values()) {
    try { if (await deliver(db, j.table, j.ids, j.who, listedMessage(j.title, j.listing), j.table === "demand_requests" ? j.listing.id : undefined)) sent++; } catch { failed++; }
  }
  return { matched: jobs.size, sent, failed };
}

/** Admin pressed "Notify now" for one request and one listing. */
export async function notifyOne(requestId: string, listingId: string) {
  const db = createAdminClient();
  const { data: r } = await db.from("demand_requests")
    .select("id, user_id, email, notified_at, perfumes(brand, name)").eq("id", requestId).maybeSingle();
  const { data: l } = await db.from("listings")
    .select("id, profiles!inner(username)").eq("id", listingId).eq("is_hidden", false).eq("status", "available").maybeSingle();
  if (!r || (!r.user_id && !r.email)) throw new Error("This request has no contact, so there is nobody to message.");
  if (r.notified_at) throw new Error("Already notified.");
  if (!l) throw new Error("That listing is no longer available.");
  const p = r.perfumes as unknown as { brand: string; name: string };
  return deliver(db, "demand_requests", [r.id], r, listedMessage(`${p.brand} ${p.name}`, l as unknown as Listing), l.id);
}
