// Who deserves a "come back and list" email, and what it should say. Pure so it can be tested.

export type NudgeProfile = {
  id: string;
  email: string | null;
  display_name: string | null;
  created_at: string;
  digest_opt_out: boolean | null;
};
export type NudgeInput = {
  profiles: NudgeProfile[];
  listingsByUser: Map<string, { count: number; lastAt: string | null }>;
  draftsByUser: Map<string, number>;
  lastNudgeByUser: Map<string, string>;
  now?: number;
};
export type NudgeKind = "first_listing" | "finish_drafts" | "refresh_shop";
export type NudgeTarget = { profile: NudgeProfile; kind: NudgeKind; listingCount: number; drafts: number };

const DAY = 86400000;
export const COOLDOWN_DAYS = 14;
const MIN_ACCOUNT_AGE_DAYS = 3;
const STALE_DAYS = 14;

export function pickNudgeTargets({ profiles, listingsByUser, draftsByUser, lastNudgeByUser, now = Date.now() }: NudgeInput): NudgeTarget[] {
  const out: NudgeTarget[] = [];
  for (const p of profiles) {
    if (!p.email || p.digest_opt_out) continue;
    const last = lastNudgeByUser.get(p.id);
    if (last && now - new Date(last).getTime() < COOLDOWN_DAYS * DAY) continue;
    const l = listingsByUser.get(p.id) ?? { count: 0, lastAt: null };
    const drafts = draftsByUser.get(p.id) ?? 0;
    const ageDays = (now - new Date(p.created_at).getTime()) / DAY;
    const idleDays = l.lastAt ? (now - new Date(l.lastAt).getTime()) / DAY : Infinity;

    let kind: NudgeKind | null = null;
    if (drafts > 0) kind = "finish_drafts";
    else if (l.count === 0 && ageDays >= MIN_ACCOUNT_AGE_DAYS) kind = "first_listing";
    else if (l.count > 0 && idleDays >= STALE_DAYS) kind = "refresh_shop";
    if (kind) out.push({ profile: p, kind, listingCount: l.count, drafts });
  }
  return out;
}

export function nudgeCopy(t: NudgeTarget, site: string) {
  const name = t.profile.display_name?.split(" ")[0] || "there";
  const go = (path: string) => `${site}${path}`;
  switch (t.kind) {
    case "finish_drafts":
      return { subject: `${t.drafts} perfume${t.drafts === 1 ? "" : "s"} waiting for a photo`, headline: `Almost live, ${name}`, body: `You saved ${t.drafts} draft${t.drafts === 1 ? "" : "s"}. Add a photo to each and they go live for buyers.`, cta: "Finish my drafts", href: go("/dashboard/listings/import") };
    case "first_listing":
      return { subject: "Post your first perfume in about a minute", headline: `Ready when you are, ${name}`, body: "Buyers in Bangladesh are looking for decants, partials and full bottles. Got a stock list in Excel or WhatsApp? Import all of it at once.", cta: "List my perfumes", href: go("/dashboard/listings") };
    default:
      return { subject: "Is your shop still up to date?", headline: `Quick check, ${name}`, body: "Fresh shops get more messages. Mark what's sold, update prices, or add something new. It takes a minute.", cta: "Open my listings", href: go("/dashboard/listings") };
  }
}
