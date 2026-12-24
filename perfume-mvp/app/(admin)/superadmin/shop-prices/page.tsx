"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { timeAgo } from "@/lib/listingUtils";

type Product = { shop: string; shopName: string; product_key: string; url: string; title: string; perfumes: { name: string; brand: string; slug: string } | null };
type Data = { products: Product[]; health: { shop: string; prices: number; last: string | null }[] };

const small = "min-h-[36px] rounded-lg border border-gray-300 px-3 text-xs font-medium disabled:opacity-50";
const PAGE = 50;

export default function ShopPricesPage() {
  const qc = useQueryClient();
  const [typed, setTyped] = useState("");
  const [slug, setSlug] = useState("");
  const [shown, setShown] = useState(PAGE);
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["admin-shop-prices", slug],
    queryFn: async () => {
      const r = await fetch(`/api/admin/shop-prices${slug ? `?slug=${encodeURIComponent(slug)}` : ""}`);
      const d = await r.json();
      if (!r.ok) throw new Error(d.error ?? "Could not load");
      return d as Data;
    },
  });
  const decide = useMutation({
    mutationFn: async (v: { p: Product; status: "approved" | "rejected" }) => {
      const r = await fetch("/api/admin/shop-prices", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ shop: v.p.shop, product_key: v.p.product_key, status: v.status }) });
      if (!r.ok) throw new Error((await r.json()).error ?? "Did not save");
      return v;
    },
    onSuccess: ({ p, status }) => {
      toast.success(status === "approved" ? "Shown on the perfume page within 10 minutes." : "Hidden for good.");
      qc.setQueryData<Data>(["admin-shop-prices", slug], (d) => d && { ...d, products: d.products.filter((x) => x.shop !== p.shop || x.product_key !== p.product_key) });
    },
    onError: (e) => toast.error(e.message),
  });
  // Accepts a pasted page address as well as the bare last part.
  const search = (v: string) => { setSlug(v.trim().split(/[?#]/)[0].replace(/\/+$/, "").split("/").pop() ?? ""); setShown(PAGE); };

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="text-2xl font-bold text-gray-900">Shop prices</h1>
      <p className="mt-2 text-sm text-gray-600">Prices from other shops, read every night. Products we are not sure about wait here and stay hidden until you decide.</p>

      <form className="mt-6 flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); search(typed); }}>
        <label className="grow text-sm font-medium text-gray-900">Fix a wrong price: paste the perfume page link
          <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="/fragrance/armaf-club-de-nuit-untold" className="mt-1 block min-h-[44px] w-full rounded-xl border border-gray-300 px-3 font-normal" />
        </label>
        <button className="min-h-[44px] rounded-xl bg-gray-900 px-5 text-sm font-medium text-white">Show its prices</button>
        {slug && <button type="button" className="min-h-[44px] px-2 text-sm underline" onClick={() => { setTyped(""); search(""); }}>Back to waiting list</button>}
      </form>

      {isPending && <p className="mt-6 text-sm text-gray-600">Loading…</p>}
      {isError && <p role="alert" className="mt-6 text-sm text-red-700">Could not load the prices. <button onClick={() => refetch()} className="underline">Try again</button></p>}
      {data && (
        <>
          <section className="mt-6 rounded-2xl border border-gray-200 bg-white p-5">
            <h2 className="text-lg font-semibold text-gray-900">{slug ? `Shown on ${slug}` : "Is this the same perfume?"} ({data.products.length})</h2>
            {data.products.length === 0 && <p className="mt-2 text-sm text-gray-600">{slug ? "No shop prices on that page." : "Nothing to check."}</p>}
            <ul className="mt-2 divide-y divide-gray-100 text-sm">
              {data.products.slice(0, shown).map((p) => (
                <li key={`${p.shop}:${p.product_key}`} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0 flex-1 basis-72">
                    <a href={p.url} target="_blank" rel="noopener noreferrer" className="font-medium text-gray-900 underline underline-offset-2">{p.title}</a>
                    <p className="text-gray-600">{p.shopName}. Our page: {p.perfumes ? `${p.perfumes.brand} ${p.perfumes.name}` : "none"}</p>
                  </div>
                  <div className="flex gap-2">
                    {!slug && <button className={small} disabled={decide.isPending} onClick={() => decide.mutate({ p, status: "approved" })}>Same, show it</button>}
                    <button className={small} disabled={decide.isPending} onClick={() => decide.mutate({ p, status: "rejected" })}>{slug ? "Wrong, hide it" : "Not the same"}</button>
                  </div>
                </li>
              ))}
            </ul>
            {data.products.length > shown && <button className={`${small} mt-3`} onClick={() => setShown(shown + PAGE)}>Show more</button>}
          </section>

          <section className="mt-6 overflow-x-auto rounded-xl border border-gray-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-gray-50 text-xs uppercase tracking-wide text-gray-500"><tr><th className="px-4 py-3">Shop</th><th className="px-4 py-3">Prices shown</th><th className="px-4 py-3">Last read</th></tr></thead>
              <tbody>
                {data.health.map((h) => (
                  <tr key={h.shop} className="border-b last:border-0"><td className="px-4 py-2">{h.shop}</td><td className="px-4 py-2 tabular-nums">{h.prices.toLocaleString()}</td><td className="px-4 py-2">{h.last ? timeAgo(h.last) : "Never"}</td></tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}
    </div>
  );
}
