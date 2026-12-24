import Link from "next/link";
import Image from "next/image";
import DemandRequestButtons from "@/components/perfume/DemandRequestButtons";
import ShopImage from "@/components/perfume/ShopImage";
import Rail from "@/components/ui/Rail";
import { L } from "@/lib/lang";
import { effectivePrice, formatTaka } from "@/lib/listingUtils";
import { groupByShop, type ShopGroup } from "@/lib/queries/shopOffers";
import { shopName } from "@/lib/shops";

export type FragranceListing = {
  id: string;
  user_id?: string;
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
export type ShopOffer = { shop: string; url: string; title: string; size_ml: number | null; price: number; in_stock: boolean; checked_at: string; image_url: string | null };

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
          <div className="mt-3"><Rail label={{ en: `${name} on Cloud PerfumeBD`, bn: `Cloud PerfumeBD-তে ${name}` }} className="[--n:2.15] sm:[--n:3.2]">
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
                      {l.images?.[0] && (
                        <Image
                          src={l.images[0]} alt={`${name} from ${seller.display_name ?? seller.username}`} fill
                          sizes="(max-width: 640px) 45vw, 270px" className="object-cover transition duration-500 group-hover:scale-105"
                        />
                      )}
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
          </Rail></div>
          {!listings.some((l) => (l.type ?? "").toLowerCase() === "decant") && <DemandRequestButtons perfumeId={perfumeId} only="decant" />}
        </>
      )}
    </section>
  );
}

const SIZES_SHOWN = 3;

function SizeRow({ o }: { o: ShopGroup["offers"][number] }) {
  return (
    <a
      href={o.url} target="_blank" rel="nofollow noopener noreferrer"
      className={`block border-t border-black/5 px-2 py-1.5 text-xs sm:px-3 ${o.lowest ? "bg-[#fbf3dc]" : ""} hover:bg-[#f7ecca]`}
    >
      <span className="flex flex-wrap justify-between gap-x-1">
        <span className="text-gray-600">{o.size_ml ? `${o.size_ml} ml` : <L en="Size on site" bn="সাইজ সাইটে" />}</span>
        <span className={`font-semibold ${o.in_stock ? "text-[#1a1a1a]" : "text-gray-500"}`}>
          {formatTaka(o.price)}
          {o.lowest && <span className="sr-only"> <L en="lowest price for this size" bn="এই সাইজে সবচেয়ে কম দাম" /></span>}
        </span>
      </span>
      <span className={`mt-0.5 flex items-center gap-1 text-[0.6875rem] ${o.in_stock ? "text-green-700" : "text-red-700"}`}>
        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${o.in_stock ? "bg-green-600" : "bg-red-600"}`} aria-hidden />
        {o.in_stock ? <L en="In stock" bn="স্টকে আছে" /> : <L en="Out of stock" bn="স্টকে নেই" />}
      </span>
    </a>
  );
}

/** One card per shop, with every size it sells. */
function ShopCard({ g, image }: { g: ShopGroup; image: string | null }) {
  const [first] = g.offers;
  const rest = g.offers.slice(SIZES_SHOWN);
  const picture = g.offers.find((o) => o.image_url) ?? first;
  return (
    <li>
      <div className="group flex h-full flex-col overflow-hidden rounded-xl border border-black/10 bg-white transition hover:border-[#d4af37]/60 hover:shadow-md">
        <a href={first.url} target="_blank" rel="nofollow noopener noreferrer" className="block">
          <span className={`block aspect-square overflow-hidden bg-white p-1.5 ${first.in_stock ? "" : "opacity-50"}`}>
            <ShopImage src={picture.image_url} fallback={image} alt={picture.title} />
          </span>
          <span className="flex min-h-11 flex-col justify-center border-t border-black/5 px-2 py-1.5 sm:px-3">
            <span className="line-clamp-2 text-xs font-semibold leading-snug text-[#1a1a1a] sm:text-sm">{shopName(g.shop)}</span>
          </span>
        </a>
        {g.offers.slice(0, SIZES_SHOWN).map((o) => <SizeRow key={o.size_ml} o={o} />)}
        {rest.length > 0 && (
          <details className="border-t border-black/5">
            <summary className="flex min-h-9 cursor-pointer list-none items-center justify-center text-xs font-medium text-[#8a6d00] [&::-webkit-details-marker]:hidden">
              <L en={`+${rest.length} more`} bn={`আরও ${rest.length.toLocaleString("bn-BD")}টি`} />
            </summary>
            {rest.map((o) => <SizeRow key={o.size_ml} o={o} />)}
          </details>
        )}
      </div>
    </li>
  );
}

export function OtherShops({ offers, name, image }: { offers: ShopOffer[]; name: string; image: string | null }) {
  if (offers.length === 0) return null;
  const shops = groupByShop(offers);
  // Oldest check among the offers, so the date is never more flattering than the prices.
  const checked = offers.reduce((a, o) => (o.checked_at < a ? o.checked_at : a), offers[0].checked_at);
  const date = (lang: string) => new Date(checked).toLocaleDateString(lang, { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });
  return (
    <section className={card} id="shops">
      <h2 className={heading}><L en="In other shops" bn="অন্য দোকানে" /></h2>
      <p className="mt-0.5 text-xs text-gray-600">
        <L en={`${shops.length} shop${shops.length === 1 ? "" : "s"}, lowest starting price first.`} bn={`${shops.length.toLocaleString("bn-BD")}টি দোকান, কম দাম থেকে শুরু।`} />
        {shops.some((g) => g.offers.some((o) => o.lowest)) && (
          <> <span className="rounded bg-[#fbf3dc] px-1 font-medium text-[#1a1a1a]"><L en="Gold is the lowest price for that size." bn="সোনালি মানে ওই সাইজে সবচেয়ে কম দাম।" /></span></>
        )}
      </p>
      <div className="mt-3">
        <Rail label={{ en: `${name} in other shops`, bn: `অন্য দোকানে ${name}` }} className="[--n:3.2] sm:[--n:4.3] md:[--n:5.3]">
          {shops.map((g) => <ShopCard key={g.shop} g={g} image={image} />)}
        </Rail>
      </div>
      <p className="mt-3 text-xs text-gray-500">
        <L
          en={`Prices, stock and pictures come from each shop's website, checked ${date("en-GB")}. They may have changed, so confirm with the shop.`}
          bn={`দাম, স্টক ও ছবি প্রতিটি দোকানের ওয়েবসাইট থেকে নেওয়া, ${date("bn-BD")} তারিখে দেখা। দাম বা স্টক বদলাতে পারে, কেনার আগে দোকানে নিশ্চিত হয়ে নিন।`}
        />
      </p>
    </section>
  );
}

export function PriceDrop({ perfumeId }: { perfumeId: string }) {
  return (
    <section className={`${card} text-center`}>
      <h2 className={heading}><L en="Waiting for a better price?" bn="দাম কমার অপেক্ষায়?" /></h2>
      <p className="mt-1 text-sm text-gray-600">
        <L
          en="We check our sellers and the other shops every day, and message you once when any size gets cheaper."
          bn="আমরা প্রতিদিন আমাদের সেলার আর অন্য দোকানের দাম দেখি। যেকোনো সাইজের দাম কমলেই একবার জানাবো।"
        />
      </p>
      <DemandRequestButtons perfumeId={perfumeId} only="price" />
    </section>
  );
}
