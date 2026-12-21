import "server-only";
import { Resend } from "resend";
import { createAdminClient } from "@/lib/supabaseAdmin";
import { unsubToken } from "@/lib/digestToken";
import { nudgeCopy, pickNudgeTargets, type NudgeKind } from "@/lib/sellerNudge";

const SITE = "https://www.cloudperfumebd.com";
const FROM = "Cloud PerfumeBD <no-reply@cloudperfumebd.com>";
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export const KIND_LABEL: Record<NudgeKind, string> = {
  first_listing: "Signed up but never posted",
  finish_drafts: "Has saved drafts waiting for photos",
  refresh_shop: "No new post in 14+ days",
};

/** Works out who should get a reminder. Pure read; sends nothing. */
export async function previewNudges() {
  const db = createAdminClient();
  const [{ data: profiles }, { data: listings }, { data: drafts }, { data: nudges }] = await Promise.all([
    db.from("profiles").select("id, email, display_name, created_at, digest_opt_out").eq("status", "active"),
    db.from("listings").select("user_id, created_at"),
    db.from("listing_drafts").select("user_id"),
    db.from("seller_nudges").select("user_id, sent_at").order("sent_at", { ascending: false }),
  ]);

  const listingsByUser = new Map<string, { count: number; lastAt: string | null }>();
  for (const l of listings ?? []) {
    const cur = listingsByUser.get(l.user_id) ?? { count: 0, lastAt: null as string | null };
    cur.count++;
    if (!cur.lastAt || l.created_at > cur.lastAt) cur.lastAt = l.created_at;
    listingsByUser.set(l.user_id, cur);
  }
  const draftsByUser = new Map<string, number>();
  for (const d of drafts ?? []) draftsByUser.set(d.user_id, (draftsByUser.get(d.user_id) ?? 0) + 1);
  const lastNudgeByUser = new Map<string, string>();
  for (const n of nudges ?? []) if (!lastNudgeByUser.has(n.user_id)) lastNudgeByUser.set(n.user_id, n.sent_at);

  return pickNudgeTargets({ profiles: profiles ?? [], listingsByUser, draftsByUser, lastNudgeByUser });
}

const CONTACT_COOLDOWN_MS = 3 * 86400000;

/** Admin-triggered: asks one seller to add a phone / WhatsApp / Facebook link so buyers can reach them. */
export async function sendContactReminder(userId: string): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  if (!process.env.RESEND_API_KEY) return { ok: false, status: 500, error: "Email service is not set up (RESEND_API_KEY is missing)." };
  const db = createAdminClient();
  const { data: p } = await db
    .from("profiles")
    .select("id, email, display_name, contact_number, whatsapp_number, facebook_link")
    .eq("id", userId)
    .maybeSingle();
  if (!p) return { ok: false, status: 404, error: "Seller not found." };
  if (!p.email) return { ok: false, status: 422, error: "This seller has no email on file (they signed up with a phone number). Contact them by phone or WhatsApp instead." };

  const { data: last } = await db
    .from("seller_nudges")
    .select("sent_at")
    .eq("user_id", userId)
    .eq("kind", "missing_contact")
    .order("sent_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (last && Date.now() - new Date(last.sent_at).getTime() < CONTACT_COOLDOWN_MS) {
    return { ok: false, status: 429, error: "A contact reminder was already sent in the last 3 days." };
  }

  const name = p.display_name?.split(" ")[0] || "there";
  const missingPhone = !p.contact_number && !p.whatsapp_number;
  const ask = missingPhone
    ? "Please add a phone number or WhatsApp number, and a Facebook link if you have one."
    : "Please add a WhatsApp number or Facebook link as a second way to reach you.";
  const html = `<div style="font-family:Georgia,serif;max-width:560px;margin:auto;color:#1a1a1a">
<h2>Buyers can't reach you yet, ${esc(name)}</h2>
<p style="line-height:1.6">Your listing on Cloud PerfumeBD is live, but your profile has no contact details, so interested buyers have no way to message you. ${esc(ask)} It takes about a minute.</p>
<p style="margin:28px 0"><a href="${SITE}/dashboard/profile" style="background:#1a1a1a;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none">Add my contact details</a></p>
<p style="font-size:12px;color:#999;margin-top:32px">You get this because you have a seller account on Cloud PerfumeBD.</p></div>`;
  const resend = new Resend(process.env.RESEND_API_KEY);
  const { error } = await resend.emails.send({ from: FROM, to: [p.email], subject: "Add your contact details so buyers can reach you", html });
  if (error) { console.error("contact reminder failed", userId, error); return { ok: false, status: 502, error: "Could not send the email." }; }
  await db.from("seller_nudges").insert({ user_id: userId, kind: "missing_contact" });
  return { ok: true };
}

/** onlyIds: send to just these people (still only if they qualify now). */
export async function sendNudges(onlyIds?: string[]) {
  if (!process.env.RESEND_API_KEY) throw new Error("Email service is not set up (RESEND_API_KEY is missing).");
  const db = createAdminClient();
  const resend = new Resend(process.env.RESEND_API_KEY);
  const targets = (await previewNudges()).filter((t) => !onlyIds || onlyIds.includes(t.profile.id));
  let sent = 0;
  for (const t of targets) {
    const c = nudgeCopy(t, SITE);
    const unsub = `${SITE}/api/digest/unsubscribe?u=${t.profile.id}&t=${unsubToken(t.profile.id)}`;
    const html = `<div style="font-family:Georgia,serif;max-width:560px;margin:auto;color:#1a1a1a">
<h2>${esc(c.headline)}</h2><p style="line-height:1.6">${esc(c.body)}</p>
<p style="margin:28px 0"><a href="${c.href}" style="background:#1a1a1a;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none">${esc(c.cta)}</a></p>
<p style="font-size:12px;color:#999;margin-top:32px">You get this because you have a Cloud PerfumeBD account. <a href="${unsub}" style="color:#999">Unsubscribe</a></p></div>`;
    const { error } = await resend.emails.send({ from: FROM, to: [t.profile.email!], subject: c.subject, html, headers: { "List-Unsubscribe": `<${unsub}>` } });
    if (error) { console.error("seller nudge failed", t.profile.id, error); continue; }
    await db.from("seller_nudges").insert({ user_id: t.profile.id, kind: t.kind });
    sent++;
  }
  return { sent, candidates: targets.length };
}
