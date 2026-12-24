"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import PerfumeComboBox from "@/components/perfume/PerfumeComboBox";
import { useSessionUserId } from "@/lib/hooks/useSessionUserId";
import { formatTaka } from "@/lib/listingUtils";
import { pricePosition, type SizeMarket } from "@/lib/market";

type Mine = {
  id: string; title: string; type: string | null; url: string | null; known: boolean;
  views: number; visitors: number; contacts: number;
  sizes: { size_ml: number | null; price: number; market: SizeMarket | null }[];
};
type Wanted = { perfume_id: string; slug: string; name: string; brand: string; requests: number; viewers: number };
type Overview = { mine: Mine[]; wanted: Wanted[] };
type Lookup = { perfume: { slug: string; name: string; brand: string }; sizes: SizeMarket[] };

const card = "mt-6 rounded-2xl border border-gray-200 bg-white p-5";

async function get<T>(url: string): Promise<T> {
  const r = await fetch(url);
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error ?? "Could not load");
  return d as T;
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function Position({ price, market }: { price: number; market: SizeMarket | null }) {
  if (!market) return <span className="text-gray-500">Nobody else sells this size</span>;
  const p = pricePosition(price, market.middle);
  if (p.side === "same") return <span className="font-medium text-gray-900">Same as the market</span>;
  return <span className={`font-medium ${p.side === "below" ? "text-emerald-700" : "text-amber-700"}`}>{p.pct}% {p.side === "below" ? "cheaper" : "dearer"} than most</span>;
}

/** Who sells it at each size, cheapest first. */
function Sizes({ sizes }: { sizes: SizeMarket[] }) {
  if (sizes.length === 0) return <p className="mt-4 text-sm text-gray-600">Nobody is selling this right now. You would be the first.</p>;
  return (
    <ul className="mt-4 divide-y divide-gray-100">
      {sizes.map((s) => (
        <li key={s.size_ml}>
          <details className="group py-1">
            <summary className="flex min-h-[44px] cursor-pointer flex-wrap items-center gap-x-4 gap-y-1 text-sm">
              <span className="w-16 font-semibold text-gray-900">{s.size_ml} ml</span>
              <span className="text-gray-900">{s.low === s.high ? formatTaka(s.low) : `${formatTaka(s.low)} to ${formatTaka(s.high)}`}</span>
              {s.sellers > 1 && <span className="text-gray-600">middle price {formatTaka(s.middle)}</span>}
              <span className="ml-auto text-gray-600 underline underline-offset-2">{count(s.sellers, "seller", "sellers")}</span>
            </summary>
            <ul className="pb-3 pl-4 text-sm">
              {s.offers.map((o) => (
                <li key={o.from} className="flex justify-between gap-4 py-1">
                  {o.url ? <a href={o.url} target="_blank" rel="noopener noreferrer" className="text-gray-700 underline underline-offset-2">{o.from}</a> : <span>{o.from}</span>}
                  <span className="tabular-nums text-gray-900">{formatTaka(o.price)}</span>
                </li>
              ))}
            </ul>
          </details>
        </li>
      ))}
    </ul>
  );
}

export default function MarketPage() {
  const userId = useSessionUserId();
  const [text, setText] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const overview = useQuery({ queryKey: ["market", userId], queryFn: () => get<Overview>("/api/dashboard/market"), enabled: !!userId });
  const lookup = useQuery({ queryKey: ["market-perfume", picked], queryFn: () => get<Lookup>(`/api/dashboard/market?perfume=${picked}`), enabled: !!picked });
  const { mine = [], wanted = [] } = overview.data ?? {};

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="text-2xl font-bold text-gray-900">Market prices</h1>
      <p className="mt-2 text-sm text-gray-600">What other sellers and Bangladeshi shops charge for the same perfume in the same size. Shop prices are updated every night.</p>

      <section className={card}>
        <h2 className="text-lg font-semibold text-gray-900">Check a price before you list</h2>
        <div className="mt-3 max-w-md">
          <PerfumeComboBox label="Perfume" placeholder="Type a name, for example Hawas" value={text} onChange={setText} onSelect={(m) => setPicked(m?.id ?? null)} />
        </div>
        {picked && lookup.isPending && <p className="mt-4 text-sm text-gray-600">Loading prices…</p>}
        {lookup.isError && <p role="alert" className="mt-4 text-sm text-red-700">{lookup.error.message}</p>}
        {picked && lookup.data && <Sizes sizes={lookup.data.sizes} />}
      </section>

      <section className={card}>
        <h2 className="text-lg font-semibold text-gray-900">Your listings</h2>
        <p className="mt-1 text-sm text-gray-600">Views and contact clicks are from the last 30 days.</p>
        {overview.isPending && <p className="mt-4 text-sm text-gray-600">Loading your listings…</p>}
        {overview.isError && (
          <p role="alert" className="mt-4 text-sm text-red-700">{overview.error.message} <button onClick={() => overview.refetch()} className="min-h-[44px] underline">Try again</button></p>
        )}
        {overview.data && mine.length === 0 && (
          <p className="mt-4 text-sm text-gray-600">You have nothing for sale yet. <Link href="/dashboard/listings" className="underline">Add a listing</Link></p>
        )}
        <ul className="mt-2 divide-y divide-gray-100">
          {mine.map((l) => (
            <li key={l.id} className="py-4">
              <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                <h3 className="font-semibold text-gray-900">{l.url ? <Link href={l.url} className="hover:underline">{l.title}</Link> : l.title}</h3>
                <p className="text-sm text-gray-600">{count(l.views, "view", "views")}, {count(l.contacts, "contact click", "contact clicks")}</p>
              </div>
              {!l.known && <p className="mt-1 text-sm text-amber-700">We could not tell which perfume this is, so there are no market prices. Check the brand and name.</p>}
              {l.known && (
                <div className="mt-2 overflow-x-auto">
                  <table className="w-full min-w-[34rem] text-left text-sm">
                    <thead className="text-xs text-gray-500"><tr><th className="py-1 pr-4 font-medium">Size</th><th className="py-1 pr-4 font-medium">Your price</th><th className="py-1 pr-4 font-medium">Others charge</th><th className="py-1 font-medium">You are</th></tr></thead>
                    <tbody>
                      {l.sizes.map((s, i) => (
                        <tr key={i}>
                          <td className="py-1 pr-4">{s.size_ml ? `${s.size_ml} ml` : "Not set"}</td>
                          <td className="py-1 pr-4 tabular-nums">{formatTaka(s.price)}</td>
                          <td className="py-1 pr-4 tabular-nums">{s.market ? `${s.market.low === s.market.high ? formatTaka(s.market.low) : `${formatTaka(s.market.low)} to ${formatTaka(s.market.high)}`} (${count(s.market.sellers, "seller", "sellers")})` : "No price yet"}</td>
                          <td className="py-1"><Position price={s.price} market={s.market} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className={card}>
        <h2 className="text-lg font-semibold text-gray-900">Wanted, but nobody lists it here</h2>
        <p className="mt-1 text-sm text-gray-600">Perfumes people asked for or looked at in the last 30 days. List one and everyone waiting for it gets a message.</p>
        {overview.data && wanted.length === 0 && <p className="mt-4 text-sm text-gray-600">Nothing yet. Check back in a few days.</p>}
        <ul className="mt-2 divide-y divide-gray-100">
          {wanted.map((w) => (
            <li key={w.perfume_id} className="flex min-h-[44px] flex-wrap items-center justify-between gap-x-6 py-2 text-sm">
              <Link href={`/fragrance/${w.slug}`} className="font-medium text-gray-900 hover:underline">{w.brand} {w.name}</Link>
              <span className="text-gray-600">
                {[w.requests > 0 && `${count(w.requests, "person is", "people are")} waiting`, w.viewers > 0 && `${count(w.viewers, "visitor", "visitors")} looked`].filter(Boolean).join(", ")}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
