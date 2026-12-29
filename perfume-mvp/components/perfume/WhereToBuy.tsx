import Link from "next/link";
import Image from "next/image";
import DemandRequestButtons from "@/components/perfume/DemandRequestButtons";
import ShopRail from "@/components/perfume/ShopRail";
import Rail from "@/components/ui/Rail";
import { L } from "@/lib/lang";
import { effectivePrice, formatTaka } from "@/lib/listingUtils";
import { groupByShop } from "@/lib/queries/shopOffers";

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
export function sizeOf(l: FragranceListing, price: number): number | null {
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
          <p className="mt-3 text-xs text-gray-500">
            <L
              en="Buy from a seller with a profile and reviews, and ask for the batch code to check authenticity before you pay."
              bn="প্রোফাইল আর রিভিউ আছে এমন সেলারের কাছ থেকে কিনুন, আর টাকা দেওয়ার আগে ব্যাচ কোড চেয়ে আসল কি না মিলিয়ে নিন।"
            />
          </p>
          {!listings.some((l) => (l.type ?? "").toLowerCase() === "decant") && <DemandRequestButtons perfumeId={perfumeId} only="decant" />}
        </>
      )}
    </section>
  );
}

export function OtherShops({ offers, name, image }: { offers: ShopOffer[]; name: string; image: string | null }) {
  if (offers.length === 0) return null;
  const shops = groupByShop(offers);
  // Oldest check among the offers, so the date is never more flattering than the prices.
  const checked = offers.reduce((a, o) => (o.checked_at < a ? o.checked_at : a), offers[0].checked_at);
  const date = (lang: string) => new Date(checked).toLocaleDateString(lang, { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });
  return (
    <section className={`${card} scroll-mt-24`} id="shops">
      <h2 className={heading}><L en="In other shops" bn="অন্য দোকানে" /></h2>
      <p className="mt-0.5 text-xs text-gray-600">
        <L en={`${shops.length} shop${shops.length === 1 ? "" : "s"}, lowest price first. Tap a card to visit the shop, or its sizes to see every price.`} bn={`${shops.length.toLocaleString("bn-BD")}টি দোকান, কম দাম আগে। দোকানে যেতে কার্ডে চাপুন, সব দাম দেখতে সাইজে চাপুন।`} />
      </p>
      <div className="mt-3">
        <ShopRail shops={shops} name={name} image={image} />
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
