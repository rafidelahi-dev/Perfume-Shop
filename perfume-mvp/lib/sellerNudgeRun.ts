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
