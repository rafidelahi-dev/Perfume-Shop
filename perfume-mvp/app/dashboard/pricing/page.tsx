"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { qk } from "@/lib/queries/key";
import { fetchMyListings } from "@/lib/queries/listings";
import { RecipeForm } from "./RecipeForm";
import { DEFAULT_SETTINGS, activeRecipe, deleteSale, fetchCosts, fetchSales, fetchSettings, saveCost, saveSettings } from "@/lib/queries/sellerTools";
import { useSessionUserId } from "@/lib/hooks/useSessionUserId";
import { listingMargin, saleProfit, suggestPrice, type CostRecipe } from "@/lib/pricing";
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
  const { data: settings = DEFAULT_SETTINGS, isSuccess: settingsLoaded } = useQuery({ queryKey: ["seller-settings", userId], queryFn: fetchSettings, enabled: !!userId });
  const { data: costs = {} } = useQuery({ queryKey: ["seller-costs", userId], queryFn: fetchCosts, enabled: !!userId });
  const { data: listings = [] } = useQuery<L[]>({ queryKey: qk.userListings(userId), queryFn: fetchMyListings as never, enabled: !!userId });

  const { data: sales = [] } = useQuery({ queryKey: ["seller-sales", userId], queryFn: fetchSales, enabled: !!userId });
  const [margin, setMargin] = useState("20");
  const [round, setRound] = useState("10");
  const [rate, setRate] = useState("");
  const [tab, setTab] = useState<"simple" | "detailed">("simple");
  useEffect(() => {
    setTab(settings.pricing_mode);
    setMargin(String(settings.default_margin_pct)); setRound(String(settings.round_to)); setRate(settings.per_ml_rate ? String(settings.per_ml_rate) : "");
  }, [settings]);

  const save = useMutation({
    mutationFn: (recipe?: CostRecipe) => saveSettings(recipe
      ? { ...settings, round_to: Number(round), pricing_mode: "detailed", cost_recipe: recipe }
      : { ...settings, default_margin_pct: Number(margin), round_to: Number(round), per_ml_rate: rate ? Number(rate) : null, pricing_mode: "simple" }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["seller-settings", userId] }); toast.success("Saved. New listings will use this."); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not save."),
  });
  const marginOk = Number(margin) >= 0 && Number(margin) <= 500;

  const recipe = activeRecipe(settings);
  const rows = useMemo(() => listings.map((l) => ({ l, cost: costs[l.id], m: listingMargin(l, costs[l.id], recipe) })), [listings, costs, recipe]);
  const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
  const byId = useMemo(() => new Map(listings.map((l) => [l.id, l])), [listings]);
  const monthSales = sales.filter((x) => new Date(x.sold_at) >= monthStart);
  const monthRevenue = monthSales.reduce((a, x) => a + x.price * x.qty, 0);
  const realised = monthSales.reduce((a, x) => a + (saleProfit(x, x.listing_id ? byId.get(x.listing_id) : undefined, x.listing_id ? costs[x.listing_id] : null, recipe)?.profit ?? 0), 0);
  const unknownCost = monthSales.filter((x) => !(x.listing_id && costs[x.listing_id])).length;
  const potential = rows.filter((r) => r.l.status !== "sold" && r.m && r.l.type !== "decant").reduce((a, r) => a + (r.m?.profit ?? 0), 0);
  const withCost = rows.filter((r) => r.cost).length;

  return (
    <section className="mt-4 md:mt-12">
      <h2 className="text-lg font-semibold sm:text-2xl">My profit</h2>
      <p className="mt-1 max-w-2xl text-sm text-gray-600">
        See how much money you really make. <strong>Only you can see this page</strong>, buyers never do.
      </p>

      <ol className="mt-5 grid gap-3 sm:grid-cols-3">
        {[
          { n: 1, done: withCost > 0, t: "Tell us what you paid", d: "Type what each bottle cost you, in the table below." },
          { n: 2, done: sales.length > 0, t: "Record your sales", d: "On My Listings, press “I sold this” (bottles) or “Record a sale” (decants)." },
          { n: 3, done: monthSales.length > 0 && withCost > 0, t: "Watch your profit", d: "We subtract your cost from your sale price. The numbers below fill in by themselves." },
        ].map((st) => (
          <li key={st.n} className={`rounded-2xl border p-4 ${st.done ? "border-emerald-300 bg-emerald-50/60" : "border-black/10 bg-white"}`}>
            <p className="flex items-center gap-2 text-sm font-semibold">
              <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs ${st.done ? "bg-emerald-600 text-white" : "bg-[#1a1a1a] text-white"}`}>{st.done ? "✓" : st.n}</span>
              {st.t}
            </p>
            <p className="mt-1 text-xs text-gray-600">{st.d}</p>
          </li>
        ))}
      </ol>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Stat
          label="Profit this month"
          value={monthSales.length - unknownCost > 0 ? formatTaka(realised) : "—"}
          hint={monthSales.length ? `${monthSales.length} sale${monthSales.length === 1 ? "" : "s"}, ${formatTaka(monthRevenue)} received.${unknownCost ? ` ${unknownCost} sale${unknownCost === 1 ? "" : "s"} left out because you haven't entered the cost.` : ""}` : "No sales recorded this month yet."}
          how="Added up from every sale you recorded this month: what the buyer paid minus what that perfume cost you. For decants we only count the cost of the ml you sold, for example 5 ml out of a 100 ml bottle is 5% of what you paid."
        />
        <Stat
          label="Profit still in your stock"
          value={withCost ? formatTaka(potential) : "—"}
          hint="What you'd make if your unsold bottles sell at your current prices."
          how="For each unsold full bottle or partial that has a cost: your price minus what you paid. Decant listings are not included because you may sell them in many sizes."
        />
        <Stat
          label="Costs entered"
          value={`${withCost} of ${listings.length}`}
          hint={withCost < listings.length ? "Fill in the table below so every perfume counts." : "Every listing has a cost. Nice."}
          how="Profit can only be worked out for a perfume once you tell us what you paid for it."
        />
      </div>

      <div className="mt-8">
        <h3 className="font-semibold">Step 1 · What did you pay for each perfume?</h3>
        <p className="mt-1 max-w-2xl text-xs text-gray-600">
          Type the total price you paid for the whole bottle. For decants and partials also type the bottle size you bought in ml (for example 100). Press <strong>Save</strong> on the row, then your profit shows on the right.
        </p>
      </div>
      <div className="mt-3 overflow-x-auto rounded-2xl border border-black/5 bg-white shadow-sm">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b bg-[#f8f7f3] text-xs uppercase tracking-wide text-gray-500">
            <tr><th className="p-3">Perfume</th><th className="p-3">I paid (৳)</th><th className="p-3">Bottle size (ml)</th><th className="p-3">My profit</th></tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={4} className="p-6 text-center text-gray-500">No listings yet. <Link href="/dashboard/listings" className="underline">Add your first</Link>.</td></tr>}
            {rows.map(({ l, cost, m }) => <CostRow key={l.id} l={l} cost={cost} profit={m} onSaved={() => qc.invalidateQueries({ queryKey: ["seller-costs", userId] })} />)}
          </tbody>
        </table>
      </div>

      <div className="mt-6 rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
        <h3 className="font-semibold">Optional · Price helper</h3>
        <p className="mt-1 text-xs text-gray-600">Pick how you work out your selling price. Simple is a quick rule. Detailed counts bottles, packaging and waste, and makes your profit numbers more accurate.</p>
        <div role="tablist" className="mt-3 flex w-full rounded-full border border-black/10 bg-[#f8f7f3] p-1 text-sm sm:inline-flex sm:w-auto">
          {(["simple", "detailed"] as const).map((k) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`min-h-[40px] flex-1 rounded-full px-5 capitalize ${tab === k ? "bg-[#1a1a1a] text-white" : "text-gray-700"}`}>{k}</button>
          ))}
        </div>
      {tab === "simple" && <form onSubmit={(e) => { e.preventDefault(); if (marginOk) save.mutate(undefined); }} className="mt-3">
        <p className="mt-1 text-xs text-gray-600">When you add a listing and enter what you paid, we can suggest a selling price. Set how much extra you usually add on top.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <label className="text-sm">Extra I add on top of my cost (%)
            <input type="number" inputMode="decimal" min={0} max={500} className={`${box} mt-1 w-full`} value={margin} onChange={(e) => setMargin(e.target.value)} />
            <span className="text-xs text-gray-500">Example: you paid ৳10,000, we suggest {formatTaka(suggestPrice(10000, Number(margin) || 0, Number(round) || 1))}</span>
          </label>
          <label className="text-sm">Make prices end in
            <select className={`${box} mt-1 w-full`} value={round} onChange={(e) => setRound(e.target.value)}>
              {[1, 5, 10, 50, 100].map((r) => <option key={r} value={r}>৳{r}</option>)}
            </select>
          </label>
          <label className="text-sm">Usual decant price per ml (৳)
            <input type="number" inputMode="decimal" min={1} className={`${box} mt-1 w-full`} value={rate} onChange={(e) => setRate(e.target.value)} placeholder="optional" />
          </label>
        </div>
        <button type="submit" disabled={save.isPending || !marginOk || !settingsLoaded} className="mt-4 min-h-[44px] rounded-xl bg-[#1a1a1a] px-5 text-sm font-medium text-white disabled:opacity-50">{save.isPending ? "Saving…" : "Save"}</button>
      </form>}
        {tab === "detailed" && <>
          <label className="mt-3 block text-sm">Make prices end in
            <select className={`${box} mt-1 w-full sm:w-48`} value={round} onChange={(e) => setRound(e.target.value)}>
              {[1, 5, 10, 50, 100].map((r) => <option key={r} value={r}>৳{r}</option>)}
            </select>
          </label>
          <RecipeForm recipe={settings.cost_recipe} round={Number(round) || 1} saving={save.isPending} locked={!settingsLoaded} onSave={(r) => save.mutate(r)} />
        </>}
      </div>

      {sales.length > 0 && (
        <div className="mt-6 rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
          <h3 className="font-semibold">Your recent sales</h3>
          <p className="mt-1 text-xs text-gray-600">Green is profit, red is a loss. “no cost” means tell us what you paid in Step 1.</p>
          <ul className="mt-2 divide-y text-sm">
            {sales.slice(0, 8).map((x) => {
              const l = x.listing_id ? byId.get(x.listing_id) : undefined;
              const pr = saleProfit(x, l, x.listing_id ? costs[x.listing_id] : null, recipe);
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

    </section>
  );
}

function Stat({ label, value, hint, how }: { label: string; value: string; hint: string; how: string }) {
  return (
    <div className="rounded-2xl border border-black/5 bg-white p-4 shadow-sm">
      <p className="text-xs uppercase tracking-wide text-gray-500">{label}</p>
      <p className="mt-1 font-serif text-2xl font-semibold">{value}</p>
      <p className="mt-1 text-xs text-gray-600">{hint}</p>
      <details className="mt-2 text-xs text-gray-500">
        <summary className="cursor-pointer underline">How is this worked out?</summary>
        <p className="mt-1">{how}</p>
      </details>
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
