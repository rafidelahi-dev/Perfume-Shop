import "server-only";
import { createAdminClient } from "./supabaseAdmin";
import { listingOffers, type PricedListing } from "./market";
import { deliver, MAX_ATTEMPTS, SITE, type Message } from "./notifyRun";
import { findDrop, lowsBySize, type Drop, type Lows } from "./priceDrop";
import { fetchPerfumeListings } from "./queries/perfumeListings";
import { fetchShopOffers } from "./queries/shopOffers";

type Perfume = { id: string; slug: string; name: string; brand: string; search_terms: string[] };
const PERFUME = "id, slug, name, brand, search_terms";

/** Every price a perfume can be bought at now: our sellers and the other shops. */
async function loadPrices(perfume: Perfume) {
  const [listings, offers] = await Promise.all([fetchPerfumeListings(perfume, true), fetchShopOffers(perfume.id)]);
  // A half-used bottle is not the same thing as a full one, so its price is never compared.
  const ours = listings.filter((l) => l.type?.toLowerCase() !== "partial");
  // A seller changing their own price should not get a message about it.
  return (askerId: string | null) =>
    lowsBySize([...ours.filter((l) => l.user_id !== askerId).flatMap((l) => listingOffers(l as PricedListing)), ...offers]);
}

/** The prices to compare against later, saved when someone asks to be told about a drop. Null = no such perfume. */
export async function baselineFor(perfumeId: string, askerId: string | null): Promise<Lows | null> {
  const { data, error } = await createAdminClient().from("perfumes").select(PERFUME).eq("id", perfumeId).maybeSingle();
  if (error) throw new Error(error.message);
  return data && (await loadPrices(data as Perfume))(askerId);
}

function dropMessage(p: Perfume, d: Drop): Message {
  const title = `${p.brand} ${p.name}`;
  const change = `from Tk ${Math.round(d.was)} to Tk ${Math.round(d.now)}`;
  return {
    title, url: `${SITE}/fragrance/${p.slug}`,
    sms: `${d.size_ml}ml dropped ${change}`,
    subject: `${title} ${d.size_ml} ml is now Tk ${Math.round(d.now)}`,
    heading: `${title} got cheaper`,
    text: `The lowest price for ${d.size_ml} ml went ${change}. Prices can change again, so check before you buy.`,
    button: "See who sells it",
    askedFor: "a price alert",
  };
}

type Alert = { id: string; user_id: string | null; email: string | null; baseline: Lows; perfumes: Perfume };

/** Messages everyone whose perfume got cheaper. dry = report what would be sent, change nothing. */
export async function runPriceDrops(dry = false) {
  const db = createAdminClient();
  // shortcut: 500 open alerts a day, oldest first; page through them when there are more.
  const { data, error } = await db.from("price_alerts")
    .select(`id, user_id, email, baseline, perfumes!inner(${PERFUME})`)
    .is("notified_at", null).lt("attempts", MAX_ATTEMPTS).order("created_at").limit(500);
  if (error) throw new Error(error.message);

  const byPerfume = new Map<string, Alert[]>();
  for (const a of data as unknown as Alert[]) byPerfume.set(a.perfumes.id, [...(byPerfume.get(a.perfumes.id) ?? []), a]);

  const would: { title: string; drop: Drop }[] = [];
  let sent = 0, failed = 0;
  const check = async (alerts: Alert[]) => {
    const p = alerts[0].perfumes;
    const pricesFor = await loadPrices(p);
    for (const a of alerts) {
      const now = pricesFor(a.user_id);
      const drop = findDrop(a.baseline, now);
      if (drop) would.push({ title: `${p.brand} ${p.name}`, drop });
      if (dry) continue;
      if (drop) {
        try { if (await deliver(db, "price_alerts", [a.id], a, dropMessage(p, drop))) sent++; } catch { failed++; }
      } else if (Object.keys(now).some((size) => !(size in a.baseline))) {
        // A size that was not on sale when they asked: start watching it from today's price.
        const { error: e } = await db.from("price_alerts").update({ baseline: { ...now, ...a.baseline } }).eq("id", a.id);
        if (e) console.error("price alert baseline", a.id, e.message);
      }
    }
  };
  const groups = [...byPerfume.values()];
  for (let i = 0; i < groups.length; i += 10) {
    const results = await Promise.allSettled(groups.slice(i, i + 10).map(check));
    for (const r of results) if (r.status === "rejected") { failed++; console.error("price drop check", r.reason); }
  }
  return { checked: data.length, matched: would.length, sent, failed, ...(dry && { would }) };
}
