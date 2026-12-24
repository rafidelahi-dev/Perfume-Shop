import Link from "next/link";
import CardImage from "@/app/perfumes/components/CardImage";
import DemandRequestButtons from "@/components/perfume/DemandRequestButtons";
import { L } from "@/lib/lang";
import { effectivePrice, formatTaka } from "@/lib/listingUtils";
import { shopName } from "@/lib/shops";

export type FragranceListing = {
  id: string;
  brand: string | null;
  perfume_name: string | null;
  price: number | null;
  min_price: number | null;
  type: string | null;
  images: string[] | null;
  bottle_size_ml: number | null;
  partial_left_ml: number | null;
  decant_options: { ml: number; price: number }[] | null;
  profiles: { display_name: string | null; username: string } | null;
};
export type ShopOffer = { shop: string; url: string; title: string; size_ml: number | null; price: number; in_stock: boolean; checked_at: string };

const card = "mb-8 rounded-2xl border border-black/5 bg-white p-5 sm:p-6";
const heading = "text-lg font-serif font-semibold text-[#1a1a1a]";

/** The size the shown price is for: the cheapest decant, what is left of a partial, or the bottle. */
function sizeOf(l: FragranceListing, price: number): number | null {
  const type = (l.type ?? "").toLowerCase();
  if (type === "decant") return l.decant_options?.find((o) => Number(o.price) === price)?.ml ?? null;
  return type === "partial" ? l.partial_left_ml : l.bottle_size_ml;
}

export function OurListings({ listings, perfumeId, name }: { listings: FragranceListing[]; perfumeId: string; name: string }) {
  return (
    <section className={card} id="listings">
      <h2 className={heading}><L en="On Cloud PerfumeBD" bn="Cloud PerfumeBD-তে" /></h2>
      {listings.length === 0 ? (
        <div className="py-6 text-center">
          <p className="text-sm text-gray-600">
            <L en={`Nobody is selling ${name} here right now. We'll message you the moment someone lists it.`} bn={`এখন এখানে কেউ ${name} বিক্রি করছেন না। কেউ লিস্ট করলেই আপনাকে জানাবো।`} />
          </p>
          <DemandRequestButtons perfumeId={perfumeId} />
        </div>
      ) : (
        <>
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
            {listings.map((l) => {
              const price = effectivePrice(l);
              const size = sizeOf(l, price);
              const seller = l.profiles!;
              return (
                <li key={l.id}>
                  <Link
                    href={`/perfumes/${seller.username}/${l.id}`}
                    className="group block overflow-hidden rounded-2xl border border-black/10 bg-white transition hover:border-[#d4af37]/60 hover:shadow-md"
                  >
                    <div className="relative aspect-[4/5] overflow-hidden bg-[#f2eee4]">
                      <CardImage images={l.images ?? []} alt={`${name} from ${seller.display_name ?? seller.username}`} />
                    </div>
                    <div className="px-3 py-2.5">
                      <p className="font-semibold text-[#1a1a1a]">
                        {Number.isFinite(price) ? formatTaka(price) : <L en="Ask for price" bn="দাম জিজ্ঞেস করুন" />}
                        {size && <span className="ml-1.5 text-xs font-normal text-gray-500">{size} ml</span>}
                      </p>
                      <p className="truncate text-xs text-gray-600">{seller.display_name ?? seller.username}</p>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
          {!listings.some((l) => (l.type ?? "").toLowerCase() === "decant") && <DemandRequestButtons perfumeId={perfumeId} only="decant" />}
        </>
      )}
    </section>
  );
}

const SHOWN = 8;

function OfferRow({ o }: { o: ShopOffer }) {
  return (
    <li>
      <a
        href={o.url}
        target="_blank"
        rel="nofollow noopener noreferrer"
        className="flex min-h-[52px] items-center gap-3 py-2 text-sm hover:bg-[#fffaf0]"
      >
        <span className="w-14 shrink-0 text-gray-500">{o.size_ml ? `${o.size_ml} ml` : "—"}</span>
        <span className="min-w-0 flex-1">
          <span className="block font-medium text-[#1a1a1a]">{shopName(o.shop)}</span>
          <span className="block truncate text-xs text-gray-500">{o.title}</span>
        </span>
        <span className="shrink-0 text-right">
          <span className={`block font-semibold ${o.in_stock ? "text-[#1a1a1a]" : "text-gray-500"}`}>{formatTaka(o.price)}</span>
          <span className={`block text-xs ${o.in_stock ? "text-green-700" : "text-gray-500"}`}>
            {o.in_stock ? <L en="In stock" bn="স্টকে আছে" /> : <L en="Out of stock" bn="স্টকে নেই" />}
          </span>
        </span>
      </a>
    </li>
  );
}

export function OtherShops({ offers, name }: { offers: ShopOffer[]; name: string }) {
  if (offers.length === 0) return null;
  // Oldest check among the rows, so the date is never more flattering than the prices.
  const checked = offers.reduce((a, o) => (o.checked_at < a ? o.checked_at : a), offers[0].checked_at);
  const date = (lang: string) => new Date(checked).toLocaleDateString(lang, { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });
  const list = "divide-y divide-black/5";
  return (
    <section className={card}>
      <h2 className={heading}><L en="In other shops" bn="অন্য দোকানে" /></h2>
      <p className="mt-1 text-xs text-gray-500">
        <L
          en={`Prices for ${name} read from each shop's website, checked ${date("en-GB")}. They may have changed, so confirm with the shop.`}
          bn={`${name}-এর দাম প্রতিটি দোকানের ওয়েবসাইট থেকে নেওয়া, ${date("bn-BD")} তারিখে দেখা। দাম বদলাতে পারে, কেনার আগে দোকানে নিশ্চিত হয়ে নিন।`}
        />
      </p>
      <ul className={`mt-3 ${list}`}>{offers.slice(0, SHOWN).map((o) => <OfferRow key={o.url} o={o} />)}</ul>
      {offers.length > SHOWN && (
        <details>
          <summary className="flex min-h-[44px] cursor-pointer items-center text-sm font-medium text-[#8a6d00]">
            <L en={`Show ${offers.length - SHOWN} more`} bn={`আরও ${(offers.length - SHOWN).toLocaleString("bn-BD")}টি দেখুন`} />
          </summary>
          <ul className={list}>{offers.slice(SHOWN).map((o) => <OfferRow key={o.url} o={o} />)}</ul>
        </details>
      )}
    </section>
  );
}
