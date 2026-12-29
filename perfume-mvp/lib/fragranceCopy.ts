import { accordBn } from "@/lib/accordsBn";
import { formatTaka, typeLabel } from "@/lib/listingUtils";
import type { ShopOffer } from "@/components/perfume/WhereToBuy";

/** Seeded profiles end with an internal note that visitors should never see. */
export function publicDescription(text: string | null): string {
  return (text ?? "").replace(/\s*Profile pending admin review\.?/i, "").trim();
}

const list = (items: string[]) =>
  items.length > 1 ? `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}` : items.join("");

export function fullName(p: { name: string; brand: string }): string {
  return p.name.startsWith(p.brand) ? p.name : `${p.brand} ${p.name}`;
}

const listBn = (items: string[]) => {
  const u = [...new Set(items)].slice(0, 3);
  return u.length > 1 ? `${u.slice(0, -1).join(", ")} ও ${u[u.length - 1]}` : u.join("");
};

/** Bangla summary built from the accords and notes, so it always matches the pyramid. */
export function banglaDescription(
  p: { name: string; brand: string; accords: string[]; top_notes: string[]; heart_notes: string[]; base_notes: string[] },
  info: Record<string, { bn?: string }>
): string {
  const notes = (names: string[]) => listBn(names.map((n) => info[n.trim().toLowerCase()]?.bn ?? n));
  const tiers = [
    ["শুরুতে পাওয়া যায়", notes(p.top_notes)],
    ["মাঝে আসে", notes(p.heart_notes)],
    ["শেষে ত্বকে থেকে যায়", notes(p.base_notes)],
  ].filter(([, n]) => n);
  const parts = tiers.length === 1 ? [`মূল নোট ${tiers[0][1]}।`] : tiers.map(([lead, n]) => `${lead} ${n}।`);
  const accords = listBn(p.accords.map(accordBn));
  if (accords) parts.unshift(`ঘ্রাণের ধরন: ${accords}।`);
  return parts.length > 0 ? `${fullName(p)}। ${parts.join(" ")}` : "";
}

type OwnListing = { price: number; size: number | null; type: string | null };
type SizePrice = { price: number; size: number | null };
export type PriceFacts = { low: SizePrice; high: number; count: number; shops: number; own: number; sizes: SizePrice[]; checked: string | null };

/** What the page can honestly say about price right now: our priced listings plus shop offers in stock. Null when there is no price. */
export function priceFacts(own: OwnListing[], offers: ShopOffer[]): PriceFacts | null {
  const listed = own.filter((l) => Number.isFinite(l.price) && l.price > 0);
  const stocked = offers.filter((o) => o.in_stock && o.price > 0);
  const all: SizePrice[] = [...listed.map((l) => ({ price: l.price, size: l.size })), ...stocked.map((o) => ({ price: o.price, size: o.size_ml }))];
  if (all.length === 0) return null;
  all.sort((a, b) => a.price - b.price);
  const bySize = new Map<number, { price: number; n: number }>();
  for (const { price, size } of all) if (size) bySize.set(size, { price: bySize.get(size)?.price ?? price, n: (bySize.get(size)?.n ?? 0) + 1 });
  // The five sizes most sellers have, small to large.
  const sizes = [...bySize].sort((a, b) => b[1].n - a[1].n).slice(0, 5).sort((a, b) => a[0] - b[0]).map(([size, { price }]) => ({ size, price }));
  return {
    low: all[0],
    high: all[all.length - 1].price,
    count: all.length,
    shops: new Set(stocked.map((o) => o.shop)).size,
    own: listed.length,
    sizes,
    // Oldest check, so the date is never more flattering than the prices.
    checked: stocked.length > 0 ? stocked.reduce((a, o) => (o.checked_at < a ? o.checked_at : a), stocked[0].checked_at) : null,
  };
}

const day = (iso: string, lang: string) =>
  new Date(iso).toLocaleDateString(lang, { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const bnCount = (n: number) => n.toLocaleString("bn-BD");

type Text = { en: string; bn: string };

/** One sentence that answers "What does X cost in Bangladesh?" without the rest of the page. */
export function priceAnswer(name: string, f: PriceFacts): Text {
  const sources = [f.shops && plural(f.shops, "shop"), f.own && plural(f.own, "listing") + " on Cloud PerfumeBD"].filter(Boolean).join(" and ");
  const sourcesBn = [f.shops && `${bnCount(f.shops)}টি দোকান`, f.own && `Cloud PerfumeBD-র ${bnCount(f.own)}টি লিস্টিং`].filter(Boolean).join(" ও ");
  return {
    en: `${name} price in Bangladesh starts from ${formatTaka(f.low.price)}${f.low.size ? ` for ${f.low.size} ml` : ""}, based on ${sources}${f.checked ? ` (shop prices checked on ${day(f.checked, "en-GB")} or later)` : ""}.`,
    bn: `বাংলাদেশে ${name}-এর দাম শুরু ${formatTaka(f.low.price)} থেকে${f.low.size ? ` (${f.low.size} ml)` : ""}। ${sourcesBn} মিলিয়ে${f.checked ? `, দোকানের দাম ${day(f.checked, "bn-BD")} বা তার পরে দেখা` : ""}।`,
  };
}

/** Questions people search for one perfume. Shown on the page and reused word for word in the FAQ markup. */
export function fragranceFaq(
  p: { name: string; brand: string; accords: string[]; top_notes: string[]; heart_notes: string[]; base_notes: string[] },
  own: OwnListing[],
  offers: ShopOffer[],
  scentBn: string,
  climate: Text | null
): { q: Text; a: Text }[] {
  const name = fullName(p);
  const facts = priceFacts(own, offers);
  const shops = facts?.shops ?? 0;
  const faq: { q: Text; a: Text }[] = [];

  if (facts) {
    const answer = priceAnswer(name, facts);
    const sizes = facts.sizes.map((s) => `${s.size} ml ${formatTaka(s.price)}`).join(", ");
    faq.push({
      q: { en: `What is the price of ${name} in Bangladesh?`, bn: `বাংলাদেশে ${name}-এর দাম কত?` },
      a: {
        en: `${answer.en}${facts.sizes.length > 1 ? ` Lowest price by size: ${sizes}.` : ""} Prices change, so confirm with the seller before you buy.`,
        bn: `${answer.bn}${facts.sizes.length > 1 ? ` সাইজ অনুযায়ী সবচেয়ে কম দাম: ${sizes}।` : ""} দাম বদলাতে পারে, কেনার আগে সেলারের কাছে নিশ্চিত হয়ে নিন।`,
      },
    });
  }

  const places = [own.length > 0 && `in ${plural(own.length, "listing")} on Cloud PerfumeBD`, shops > 0 && `in stock at ${plural(shops, "shop")} we check`].filter(Boolean).join(" and ");
  const placesBn = [own.length > 0 && `Cloud PerfumeBD-তে ${bnCount(own.length)}টি লিস্টিংয়ে`, shops > 0 && `${bnCount(shops)}টি দোকানে`].filter(Boolean).join(" আর ");
  faq.push({
    q: { en: `Is ${name} available in Bangladesh?`, bn: `${name} কি বাংলাদেশে পাওয়া যায়?` },
    a: places
      ? { en: `Yes. ${name} is ${places}.`, bn: `হ্যাঁ। ${name} এখন ${placesBn} আছে।` }
      : offers.length > 0
        ? {
            en: `${name} is sold in Bangladesh, but it was out of stock at every shop we checked. You can request it on this page.`,
            bn: `${name} বাংলাদেশে বিক্রি হয়, তবে আমরা যে দোকানগুলো দেখেছি সেখানে এখন স্টক নেই। এই পেজ থেকেই রিকোয়েস্ট করতে পারেন।`,
          }
        : {
            en: `We have not found ${name} in stock with any seller or shop we check in Bangladesh. You can request it on this page to show sellers there is demand.`,
            bn: `আমরা যে সেলার ও দোকানগুলো দেখি, সেখানে ${name} এখন পাইনি। এই পেজ থেকে রিকোয়েস্ট করলে সেলাররা চাহিদাটা দেখতে পাবেন।`,
          },
  });

  const small = [...new Set(offers.filter((o) => o.in_stock && o.size_ml && o.size_ml <= 15).map((o) => o.size_ml!))].sort((a, b) => a - b);
  const smallText = small.map((ml) => `${ml} ml`).join(", ");
  const isDecant = own.some((l) => (l.type ?? "").toLowerCase() === "decant");
  if (own.length > 0 || small.length > 0) {
    faq.push({
      q: { en: `Can I buy a decant or small size of ${name}?`, bn: `${name}-এর ডিক্যান্ট বা ছোট সাইজ কি পাওয়া যায়?` },
      a: {
        en: [(isDecant || small.length === 0) && decantAnswer(name, own.map((l) => l.type)), small.length > 0 && `${isDecant ? "Other shops" : "Yes. Shops"} we check have it in ${smallText}.`].filter(Boolean).join(" "),
        bn: [
          isDecant ? `হ্যাঁ, ${name} এখন Cloud PerfumeBD-তে ডিক্যান্ট হিসেবে আছে।` : small.length === 0 && `এখন না। ${name} এখন ডিক্যান্ট হিসেবে লিস্ট করা নেই।`,
          small.length > 0 && `${isDecant ? "অন্য" : "হ্যাঁ।"} দোকানে আছে ${smallText} সাইজে।`,
        ].filter(Boolean).join(" "),
      },
    });
  }

  const accords = list(p.accords.slice(0, 3));
  const tiers = ([["top notes", p.top_notes], ["heart notes", p.heart_notes], ["base notes", p.base_notes]] as const).filter(([, n]) => n.length > 0);
  // One filled tier means the profile has a flat note list, not a real pyramid.
  const notes = list(tiers.map(([label, n]) => `${tiers.length === 1 ? "notes" : label} of ${list(n.slice(0, 4))}`));
  if (accords || notes) {
    faq.push({
      q: { en: `What does ${name} smell like?`, bn: `${name}-এর ঘ্রাণ কেমন?` },
      a: {
        en: `${name} ${accords ? `smells ${accords}${notes ? `, with ${notes}` : ""}` : `has ${notes}`}.`,
        bn: scentBn,
      },
    });
  }
  if (climate) {
    faq.push({
      q: { en: `Is ${name} good for Bangladesh's hot weather?`, bn: `বাংলাদেশের গরমে ${name} কেমন মানাবে?` },
      a: climate,
    });
  }
  return faq;
}

/** Search-result description. Opens with the price when there is one, because long descriptions are cut off. */
export function metaDescription(
  p: {
    name: string;
    brand: string;
    meta_description: string | null;
    accords: string[];
    top_notes: string[];
    heart_notes: string[];
    base_notes: string[];
  },
  price: PriceFacts | null
): string {
  // Hand-written descriptions end with a price promise; keep only the scent part before it.
  const written = p.meta_description?.match(/^(.+?)\s*Compare prices(?:, reviews)? and sellers in Bangladesh\.$/)?.[1];
  if (written) {
    return price ? `${priceLead(price)} ${written}` : `${written} See notes or request it in Bangladesh.`;
  }
  // Seeded templates all promise prices or sellers. Anything else is an admin's own text.
  if (p.meta_description && !/prices from (verified )?sellers|decant prices|decant and bottle prices/i.test(p.meta_description)) {
    return p.meta_description;
  }
  const accords = list(p.accords.slice(0, 3));
  const notes = list([...new Set([...p.top_notes, ...p.heart_notes, ...p.base_notes])].slice(0, 3));
  const scent = [accords && `${accords} scent`, notes && `${accords ? "with " : "notes of "}${notes}`].filter(Boolean).join(" ");
  if (price) return `${priceLead(price)} ${fullName(p)}${scent ? `: ${scent}` : ""}. See prices by size and full notes.`;
  return `${fullName(p)} in Bangladesh${scent ? `: ${scent}` : ""}. See full notes or request it from sellers.`;
}

const priceLead = ({ low, shops }: PriceFacts) =>
  `From ${formatTaka(low.price)}${low.size ? ` (${low.size} ml)` : ""} in Bangladesh${shops > 1 ? `, ${shops} shops compared` : ""}.`;

/** Answers "Can I buy a decant of X?" from the listings that are live right now. */
export function decantAnswer(name: string, types: (string | null)[]): string {
  if (types.length === 0) {
    return `No live listing on Cloud PerfumeBD is matched to ${name} right now. You can request it on this page to show sellers there is demand.`;
  }
  const labels = [...new Set(types.map((t) => typeLabel(t).toLowerCase()))];
  if (labels.includes("decant")) return `Yes, ${name} is currently listed as a decant on Cloud PerfumeBD.`;
  return `Not right now. ${name} is currently listed on Cloud PerfumeBD as: ${labels.join(", ")}.`;
}
