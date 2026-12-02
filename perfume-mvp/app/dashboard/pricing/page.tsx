"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { qk } from "@/lib/queries/key";
import { fetchMyListings } from "@/lib/queries/listings";
import { DEFAULT_SETTINGS, deleteSale, fetchCosts, fetchSales, fetchSettings, saveCost, saveSettings } from "@/lib/queries/sellerTools";
import { useSessionUserId } from "@/lib/hooks/useSessionUserId";
import { listingMargin, saleProfit, suggestPrice } from "@/lib/pricing";
import { formatTaka } from "@/lib/listingUtils";

type L = {
  id: string; brand: string | null; perfume_name: string | null; type: string | null; price: number | null;
  partial_left_ml: number | null; bottle_size_ml: number | null; decant_options: { ml: number; price: number }[] | null;
  status: string | null; sold_at: string | null;
};

const box = "rounded-lg border border-black/10 bg-white px-3 py-2 text-sm";

export default function PricingPage() {
  const qc = useQueryClient();
  const userId = useSessionUserId();
  const { data: settings = DEFAULT_SETTINGS } = useQuery({ queryKey: ["seller-settings", userId], queryFn: fetchSettings, enabled: !!userId });
  const { data: costs = {} } = useQuery({ queryKey: ["seller-costs", userId], queryFn: fetchCosts, enabled: !!userId });
  const { data: listings = [] } = useQuery<L[]>({ queryKey: qk.userListings(userId), queryFn: fetchMyListings as never, enabled: !!userId });

  const { data: sales = [] } = useQuery({ queryKey: ["seller-sales", userId], queryFn: fetchSales, enabled: !!userId });
  const [margin, setMargin] = useState("20");
  const [round, setRound] = useState("10");
  const [rate, setRate] = useState("");
  useEffect(() => {
    setMargin(String(settings.default_margin_pct)); setRound(String(settings.round_to)); setRate(settings.per_ml_rate ? String(settings.per_ml_rate) : "");
  }, [settings]);

  const save = useMutation({
    mutationFn: () => saveSettings({ default_margin_pct: Number(margin), round_to: Number(round), per_ml_rate: rate ? Number(rate) : null }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["seller-settings", userId] }); toast.success("Saved. New listings use these."); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not save."),
  });
  const marginOk = Number(margin) >= 0 && Number(margin) <= 500;

  const rows = useMemo(() => listings.map((l) => ({ l, cost: costs[l.id], m: listingMargin(l, costs[l.id]) })), [listings, costs]);
  const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
  const byId = useMemo(() => new Map(listings.map((l) => [l.id, l])), [listings]);
  const monthSales = sales.filter((x) => new Date(x.sold_at) >= monthStart);
  const monthRevenue = monthSales.reduce((a, x) => a + x.price * x.qty, 0);
  const realised = monthSales.reduce((a, x) => a + (saleProfit(x, x.listing_id ? byId.get(x.listing_id) : undefined, x.listing_id ? costs[x.listing_id] : null)?.profit ?? 0), 0);
  const unknownCost = monthSales.filter((x) => !(x.listing_id && costs[x.listing_id])).length;
  const potential = rows.filter((r) => r.l.status !== "sold" && r.m && r.l.type !== "decant").reduce((a, r) => a + (r.m?.profit ?? 0), 0);
  const withCost = rows.filter((r) => r.cost).length;

  return (
    <section className="mt-4 md:mt-12">
      <h2 className="text-lg font-semibold sm:text-2xl">Pricing &amp; profit</h2>
      <p className="mt-1 max-w-2xl text-sm text-gray-600">Private to you. Set your usual margin once and get suggested prices when you list. Add what you paid and see your profit per perfume.</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Stat label="Profit from sales this month" value={monthSales.length ? formatTaka(realised) : "—"} hint={monthSales.length ? `${monthSales.length} sale${monthSales.length === 1 ? "" : "s"} · ${formatTaka(monthRevenue)} in. ${unknownCost ? `${unknownCost} without a cost aren't counted.` : ""}` : "Mark a bottle sold or log a decant sale"} />
        <Stat label="Profit waiting in stock" value={withCost ? formatTaka(potential) : "—"} hint="If the unsold bottles and partials sell at your prices" />
        <Stat label="Listings with a cost" value={`${withCost} / ${listings.length}`} hint="Add costs below to see more" />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); if (marginOk) save.mutate(); }} className="mt-6 rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
        <h3 className="font-semibold">Your pricing rules</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <label className="text-sm">Margin on cost (%)
            <input type="number" inputMode="decimal" min={0} max={500} className={`${box} mt-1 w-full`} value={margin} onChange={(e) => setMargin(e.target.value)} />
            <span className="text-xs text-gray-500">Cost ৳10,000 → price {formatTaka(suggestPrice(10000, Number(margin) || 0, Number(round) || 1))}</span>
          </label>
          <label className="text-sm">Round prices to
            <select className={`${box} mt-1 w-full`} value={round} onChange={(e) => setRound(e.target.value)}>
              {[1, 5, 10, 50, 100].map((r) => <option key={r} value={r}>৳{r}</option>)}
            </select>
          </label>
          <label className="text-sm">Usual decant price per ml (৳)
            <input type="number" inputMode="decimal" min={1} className={`${box} mt-1 w-full`} value={rate} onChange={(e) => setRate(e.target.value)} placeholder="optional" />
          </label>
        </div>
        <button type="submit" disabled={save.isPending || !marginOk} className="mt-4 min-h-[44px] rounded-xl bg-[#1a1a1a] px-5 text-sm font-medium text-white disabled:opacity-50">{save.isPending ? "Saving…" : "Save rules"}</button>
      </form>

      {sales.length > 0 && (
        <div className="mt-6 rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
          <h3 className="font-semibold">Recent sales</h3>
          <ul className="mt-2 divide-y text-sm">
            {sales.slice(0, 8).map((x) => {
              const l = x.listing_id ? byId.get(x.listing_id) : undefined;
              const pr = saleProfit(x, l, x.listing_id ? costs[x.listing_id] : null);
              return (
                <li key={x.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                  <span className="min-w-0 flex-1 truncate">{l?.perfume_name ?? "Deleted listing"}{x.size_ml ? ` · ${x.size_ml}ml` : ""}{x.qty > 1 ? ` × ${x.qty}` : ""}</span>
                  <span>{formatTaka(x.price * x.qty)}</span>
                  <span className={pr ? (pr.profit >= 0 ? "text-emerald-700" : "text-red-600") : "text-gray-400"}>{pr ? `${pr.profit >= 0 ? "+" : "−"}${formatTaka(Math.abs(pr.profit))}` : "no cost"}</span>
                  <button type="button" onClick={() => deleteSale(x.id).then(() => qc.invalidateQueries({ queryKey: ["seller-sales", userId] }))} aria-label="Delete sale" className="text-xs text-gray-400 hover:text-red-600">✕</button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div className="mt-6 overflow-x-auto rounded-2xl border border-black/5 bg-white shadow-sm">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b bg-[#f8f7f3] text-xs uppercase tracking-wide text-gray-500">
            <tr><th className="p-3">Perfume</th><th className="p-3">You paid (৳)</th><th className="p-3">Bottle ml</th><th className="p-3">Profit</th></tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={4} className="p-6 text-center text-gray-500">No listings yet. <Link href="/dashboard/listings" className="underline">Add your first</Link>.</td></tr>}
            {rows.map(({ l, cost, m }) => <CostRow key={l.id} l={l} cost={cost} profit={m} onSaved={() => qc.invalidateQueries({ queryKey: ["seller-costs", userId] })} />)}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-2xl border border-black/5 bg-white p-4 shadow-sm">
      <p className="text-xs uppercase tracking-wide text-gray-500">{label}</p>
      <p className="mt-1 font-serif text-2xl font-semibold">{value}</p>
      <p className="mt-1 text-xs text-gray-500">{hint}</p>
    </div>
  );
}

function CostRow({ l, cost, profit, onSaved }: { l: L; cost?: { cost_total: number; cost_bottle_ml: number | null }; profit: { profit: number; marginPct: number } | null; onSaved: () => void }) {
  const [total, setTotal] = useState(cost ? String(cost.cost_total) : "");
  const [ml, setMl] = useState(cost?.cost_bottle_ml ? String(cost.cost_bottle_ml) : l.type === "intact" && l.bottle_size_ml ? String(l.bottle_size_ml) : "");
  const dirty = total !== (cost ? String(cost.cost_total) : "") || ml !== (cost?.cost_bottle_ml ? String(cost.cost_bottle_ml) : "");
  const save = useMutation({
    mutationFn: () => saveCost(l.id, Number(total) > 0 ? { cost_total: Number(total), cost_bottle_ml: Number(ml) > 0 ? Number(ml) : null } : null),
    onSuccess: () => { onSaved(); toast.success("Saved."); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not save."),
  });
  return (
    <tr className="border-b last:border-0">
      <td className="p-3"><div className="font-medium">{l.perfume_name}</div><div className="text-xs text-gray-500">{l.brand} · {l.type}{l.status === "sold" ? " · sold" : ""}</div></td>
      <td className="p-3"><input type="number" inputMode="numeric" min={0} aria-label="Cost" className={`${box} w-28`} value={total} onChange={(e) => setTotal(e.target.value)} /></td>
      <td className="p-3"><input type="number" inputMode="numeric" min={0} aria-label="Bottle ml" className={`${box} w-24`} value={ml} onChange={(e) => setMl(e.target.value)} /></td>
      <td className="p-3">
        {dirty ? (
          <button type="button" disabled={save.isPending} onClick={() => save.mutate()} className="rounded-full bg-[#1a1a1a] px-3 py-1.5 text-xs text-white">Save</button>
        ) : profit ? (
          <span className={profit.profit >= 0 ? "font-medium text-emerald-700" : "font-medium text-red-600"}>{formatTaka(profit.profit)} · {profit.marginPct.toFixed(0)}%</span>
        ) : <span className="text-gray-400">—</span>}
      </td>
    </tr>
  );
}
