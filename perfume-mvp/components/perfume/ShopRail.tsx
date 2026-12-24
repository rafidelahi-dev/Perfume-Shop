"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import ShopImage from "@/components/perfume/ShopImage";
import Rail from "@/components/ui/Rail";
import { L } from "@/lib/lang";
import { formatTaka } from "@/lib/listingUtils";
import type { ShopGroup } from "@/lib/queries/shopOffers";
import { shopName } from "@/lib/shops";

function Stock({ on }: { on: boolean }) {
  return (
    <span className={`flex items-center gap-1 text-[0.6875rem] ${on ? "text-green-700" : "text-red-700"}`}>
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${on ? "bg-green-600" : "bg-red-600"}`} aria-hidden />
      {on ? <L en="In stock" bn="স্টকে আছে" /> : <L en="Out of stock" bn="স্টকে নেই" />}
    </span>
  );
}

const Size = ({ ml }: { ml: number | null }) => (ml ? <>{ml} ml</> : <L en="Size on site" bn="সাইজ সাইটে" />);

/** Short cards of equal height, one per shop. A card opens the shop; its sizes unfold in one panel under the row. */
export default function ShopRail({ shops, name, image }: { shops: ShopGroup[]; name: string; image: string | null }) {
  const [openShop, setOpenShop] = useState<string | null>(null);
  const open = shops.find((g) => g.shop === openShop);
  return (
    <>
      <Rail label={{ en: `${name} in other shops`, bn: `অন্য দোকানে ${name}` }} className="[--n:3.2] sm:[--n:4.3] md:[--n:5.3]">
        {shops.map(({ shop, offers, from }) => {
          const picture = offers.find((o) => o.image_url) ?? from;
          const isOpen = shop === openShop;
          return (
            <li key={shop}>
              <div className={`group overflow-hidden rounded-xl border bg-white transition duration-300 hover:shadow-md ${isOpen ? "border-[#d4af37] shadow-md" : "border-black/10 hover:border-[#d4af37]/60"}`}>
                <a href={from.url} target="_blank" rel="nofollow noopener noreferrer" className="block">
                  <span className={`block aspect-square overflow-hidden bg-white p-1.5 ${from.in_stock ? "" : "opacity-50"}`}>
                    <ShopImage src={picture.image_url} fallback={image} alt={picture.title} />
                  </span>
                  <span className="block px-2 pb-2 sm:px-3">
                    <span className="line-clamp-2 h-[2.1rem] text-xs leading-snug text-gray-600">{shopName(shop)}</span>
                    <span className="mt-1 block text-sm font-semibold text-[#1a1a1a]">{formatTaka(from.price)}</span>
                    <span className="block text-[0.6875rem] text-gray-500"><Size ml={from.size_ml} /></span>
                    <Stock on={from.in_stock} />
                  </span>
                </a>
                {offers.length > 1 ? (
                  <button
                    type="button" aria-expanded={isOpen} aria-controls="shop-sizes" onClick={() => setOpenShop(isOpen ? null : shop)}
                    className={`flex h-11 w-full items-center justify-center gap-1 border-t border-black/5 text-xs font-medium text-[#7a5c0c] transition hover:bg-[#fbf3dc] ${isOpen ? "bg-[#fbf3dc]" : ""}`}
                  >
                    <L en={`${offers.length} sizes`} bn={`${offers.length.toLocaleString("bn-BD")}টি সাইজ`} />
                    <span className="sr-only"> {shopName(shop)}</span>
                    <ChevronDown className={`h-3.5 w-3.5 transition duration-300 ${isOpen ? "rotate-180" : ""}`} aria-hidden />
                  </button>
                ) : (
                  <span className="flex h-11 items-center justify-center border-t border-black/5 text-xs text-gray-500"><L en="1 size" bn="১টি সাইজ" /></span>
                )}
              </div>
            </li>
          );
        })}
      </Rail>
      <div id="shop-sizes" aria-live="polite">
        {open && (
          <div key={open.shop} className="unfold">
            <div className="overflow-hidden">
              <div className="mt-3 rounded-xl border border-[#d4af37]/50 bg-[#fdfaf1] p-3 sm:p-4">
                <h3 className="font-serif text-base font-semibold text-[#1a1a1a]">{shopName(open.shop)}</h3>
                <ul className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
                  {open.offers.map((o) => (
                    <li key={o.size_ml}>
                      <a
                        href={o.url} target="_blank" rel="nofollow noopener noreferrer"
                        className="block h-full rounded-lg border border-black/5 bg-white px-2.5 py-2 transition hover:border-[#d4af37]"
                      >
                        <span className="block text-xs text-gray-600"><Size ml={o.size_ml} /></span>
                        <span className={`block text-sm font-semibold ${o.in_stock ? "text-[#1a1a1a]" : "text-gray-500"}`}>{formatTaka(o.price)}</span>
                        <Stock on={o.in_stock} />
                        {o.lowest && <span className="mt-1 block text-[0.6875rem] font-medium text-[#7a5c0c]"><L en="Lowest price" bn="সবচেয়ে কম দাম" /></span>}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
