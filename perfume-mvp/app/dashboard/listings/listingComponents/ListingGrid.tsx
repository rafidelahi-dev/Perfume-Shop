"use client";
import Link from "next/link";
import { useState, useMemo } from "react";
import React from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { qk } from "@/lib/queries/key";
import { fetchMyListings, deleteMyListing } from "@/lib/queries/listings";
import { toast } from "sonner";
import Image from "next/image";
import { useSessionUserId } from "@/lib/hooks/useSessionUserId";
import { fetchMyProfile } from "@/lib/queries/profile";
import { setListingPaused, setListingSold } from "@/lib/queries/engagement";
import { buildSellPostText, listingUrl, timeAgo, formatTaka } from "@/lib/listingUtils";
import { adjustPrices, connectListing, deleteMany, fetchCosts, fetchSettings, logSales, setManySold, undoWholeSales, updateListingPrice, DEFAULT_SETTINGS, activeRecipe } from "@/lib/queries/sellerTools";
import PerfumeComboBox from "@/components/perfume/PerfumeComboBox";
import { listingMargin, type CostRecipe } from "@/lib/pricing";

// 🔹 Shape of a listing as used in this component
export interface Listing {
  id: string;
  brand: string | null;
  sub_brand?: string | null;
  perfume_name: string | null;
  type: string | null;
  min_price?: number | null;
  price: number | null;
  bottle_size_ml?: number | null;
  partial_left_ml?: number | null;
  decant_options?: { ml: number; price: number }[] | null;
  images?: string[] | null;
  status?: string | null;
  created_at?: string | null;
}

// 🔹 Props (currently not used, but kept if you want to reuse later)
interface ListingGridProps {
  searchTerm?: string;
  /** Only listings posted 14+ days ago that are still marked available. */
  staleOnly?: boolean;
}

const STALE_DAYS = 14;

export const ListingGrid: React.FC<ListingGridProps> = ({ searchTerm = "", staleOnly = false }) => {
  const userId = useSessionUserId();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [editingPrice, setEditingPrice] = useState<{ id: string; value: string } | null>(null);
  const [pct, setPct] = useState("");
  const [saleFor, setSaleFor] = useState<string | null>(null);
  const [connecting, setConnecting] = useState<{ id: string; value: string } | null>(null);
  const [sale, setSale] = useState({ ml: "", qty: "1", price: "" });
  const [now] = useState(() => Date.now());
  const qc = useQueryClient();
  const router = useRouter();

  const {
    data,
    isLoading,
    error,
  } = useQuery<Listing[], unknown>({
    queryKey: qk.userListings(userId),
    queryFn: fetchMyListings,
    enabled: !!userId,
  });

  const { data: me } = useQuery({
    queryKey: qk.profile(userId),
    queryFn: fetchMyProfile,
    enabled: !!userId,
  });

  const { data: costs = {} } = useQuery({ queryKey: ["seller-costs", userId], queryFn: fetchCosts, enabled: !!userId });
  const { data: settings = DEFAULT_SETTINGS } = useQuery({ queryKey: ["seller-settings", userId], queryFn: fetchSettings, enabled: !!userId });
  const recipe = activeRecipe(settings);
  // Same query as the Market prices page: it already knows which of my listings match a catalogue perfume.
  const { data: market } = useQuery<{ mine: { id: string; known: boolean }[] }>({
    queryKey: ["market", userId],
    queryFn: async () => {
      const res = await fetch("/api/dashboard/market");
      if (!res.ok) throw new Error("Could not load the market prices.");
      return res.json();
    },
    enabled: !!userId,
  });
  const unknown = new Set(market?.mine.filter((m) => !m.known).map((m) => m.id));

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["seller-sales", userId] });
    qc.invalidateQueries({ queryKey: qk.userListings(userId) });
    qc.invalidateQueries({ queryKey: qk.dashboardListingStats(userId) });
  };
  const errToast = (e: unknown) => toast.error(e instanceof Error ? e.message : "Something went wrong. Try again.");

  // Whole-bottle sales (full bottle / partial) are logged for profit tracking; decants use "Log a sale".
  async function syncSales(ids: string[], sold: boolean) {
    try {
      if (sold) {
        await logSales(
          (data ?? []).filter((l) => ids.includes(l.id) && l.type !== "decant" && l.price != null && l.status !== "sold")
            .map((l) => ({ listing_id: l.id, size_ml: null, qty: 1, price: Number(l.price) }))
        );
      } else {
        await undoWholeSales(ids);
      }
    } catch { /* the listing status already changed; the sales log is best-effort */ }
  }

  const logSale = useMutation({
    mutationFn: async (listing: Listing) => {
      const ml = Number(sale.ml), qty = Number(sale.qty), price = Number(sale.price);
      if (!(ml > 0) || !(qty >= 1) || !(price > 0)) throw new Error("Pick a size and enter the price you sold it for.");
      await logSales([{ listing_id: listing.id, size_ml: ml, qty, price }]);
    },
    onSuccess: () => { setSaleFor(null); qc.invalidateQueries({ queryKey: ["seller-sales", userId] }); toast.success("Sale logged. See it in Pricing & profit."); },
    onError: errToast,
  });

  const savePrice = useMutation({
    mutationFn: ({ id, price }: { id: string; price: number }) => updateListingPrice(id, price),
    onSuccess: () => { refresh(); setEditingPrice(null); toast.success("Price updated."); },
    onError: errToast,
  });
  const connect = useMutation({
    mutationFn: ({ listing, perfume }: { listing: Listing; perfume: { name: string; brand: string } }) => connectListing(listing.id, perfume, listing.perfume_name),
    onSuccess: (_d, { perfume }) => {
      refresh();
      qc.invalidateQueries({ queryKey: ["market", userId] });
      setConnecting(null);
      toast.success(`Connected. Your listing is now ${perfume.brand} ${perfume.name}.`);
    },
    onError: errToast,
  });
  const bulk = useMutation({
    mutationFn: async (a: { kind: "sold" | "relist" | "delete" | "pct" }) => {
      const ids = [...selected];
      if (a.kind === "sold" || a.kind === "relist") {
        if (a.kind === "sold") await syncSales(ids, true);
        await setManySold(ids, a.kind === "sold");
        if (a.kind === "relist") await syncSales(ids, false);
      }
      else if (a.kind === "delete") await deleteMany(ids);
      else await adjustPrices((data ?? []).filter((l) => selected.has(l.id)) as never, Number(pct), settings.round_to);
    },
    onSuccess: (_d, a) => {
      refresh();
      setSelected(new Set());
      setPct("");
      toast.success(a.kind === "pct" ? "Prices updated." : a.kind === "delete" ? "Deleted." : "Done.");
    },
    onError: errToast,
  });

  const toggleSold = useMutation({
    mutationFn: async ({ id, sold }: { id: string; sold: boolean }) => {
      if (sold) await syncSales([id], true); // log before the status flips so we can tell it wasn't sold yet
      await setListingSold(id, sold);
      if (!sold) await syncSales([id], false);
    },
    onSuccess: (_d, { sold }) => {
      qc.invalidateQueries({ queryKey: qk.userListings(userId) });
      qc.invalidateQueries({ queryKey: qk.dashboardListingStats(userId) });
      qc.invalidateQueries({ queryKey: ["seller-sales", userId] });
      toast.success(sold ? "Marked as sold." : "Back on the market.");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not update the listing."),
  });

  const togglePaused = useMutation({
    mutationFn: ({ id, paused }: { id: string; paused: boolean }) => setListingPaused(id, paused),
    onSuccess: (_d, { paused }) => {
      refresh();
      toast.success(paused ? "Paused. Buyers will not see it until you resume." : "Back on the market.");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not update the listing."),
  });

  async function copyPost(l: Listing) {
    const text = buildSellPostText(l, listingUrl(me?.username, l.id));
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Sell post copied. Paste it in your Facebook group.");
    } catch {
      toast.error("Could not copy. Select and copy manually.");
    }
  }

  const filteredListings: Listing[] = useMemo(() => {
    if (!data) return [];
    const lower = searchTerm.toLowerCase();
    return data.filter((l) => {
      if (staleOnly) {
        const age = l.created_at ? (now - new Date(l.created_at).getTime()) / 86400000 : 0;
        if (l.status === "sold" || l.status === "paused" || age < STALE_DAYS) return false;
      }
      const brand = l.brand ?? "";
      const sub = l.sub_brand ?? "";
      const name = l.perfume_name ?? "";
      return (
        brand.toLowerCase().includes(lower) ||
        sub.toLowerCase().includes(lower) ||
        name.toLowerCase().includes(lower)
      );
    });
  }, [data, searchTerm, staleOnly, now]);

  const destroy = useMutation({
    mutationFn: (id: string) => deleteMyListing(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.userListings(userId) });
      toast.success("Listing deleted successfully!");
    },
  });

  function confirmAndDelete(id: string) {
    const ok = window.confirm("Delete this listing permanently?");
    if (!ok) return;
    destroy.mutate(id);
  }

  if (userId === null) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#1a1a1a] mb-4"></div>
        <p className="text-gray-600 font-medium">Checking user session...</p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#1a1a1a] mb-4"></div>
        <p className="text-gray-600 font-medium">Loading your listings...</p>
      </div>
    );
  }

  if (error) {
    const message =
      error instanceof Error ? error.message : "Unknown error occurred.";
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-100 mb-4">
          <svg
            className="h-6 w-6 text-red-600"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
        </div>
        <h3 className="text-lg font-semibold text-red-800 mb-2">
          Unable to load listings
        </h3>
        <p className="text-red-700 mb-4">
          There was an error loading your perfume listings: {message}
        </p>
        <button
          onClick={() => window.location.reload()}
          className="rounded-lg bg-red-600 px-4 py-2 text-white hover:bg-red-700 transition-colors font-medium"
        >
          Try Again
        </button>
      </div>
    );
  }

  return (
    <div>
      {selected.size > 0 && (
        <div className="sticky top-16 z-20 mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-[#1a1a1a]/10 bg-white p-3 shadow-lg lg:top-4">
          <span className="text-sm font-semibold">{selected.size} selected</span>
          <button type="button" disabled={bulk.isPending} onClick={() => bulk.mutate({ kind: "sold" })} className="rounded-full border px-3 py-1.5 text-xs hover:bg-gray-50">Mark sold</button>
          <button type="button" disabled={bulk.isPending} onClick={() => bulk.mutate({ kind: "relist" })} className="rounded-full border px-3 py-1.5 text-xs hover:bg-gray-50">Relist</button>
          <span className="flex items-center gap-1">
            <input type="number" inputMode="decimal" value={pct} onChange={(e) => setPct(e.target.value)} placeholder="±%" aria-label="Percent change" className="w-16 rounded-full border px-3 py-1.5 text-xs" />
            <button type="button" disabled={bulk.isPending || !pct || Number(pct) === 0 || Number(pct) <= -90} onClick={() => bulk.mutate({ kind: "pct" })} className="rounded-full border px-3 py-1.5 text-xs hover:bg-gray-50 disabled:opacity-40">Change prices</button>
          </span>
          <button type="button" disabled={bulk.isPending} onClick={() => window.confirm(`Delete ${selected.size} listing(s) permanently?`) && bulk.mutate({ kind: "delete" })} className="rounded-full border px-3 py-1.5 text-xs text-red-600 hover:bg-red-50">Delete</button>
          <button type="button" onClick={() => setSelected(new Set())} className="ml-auto text-xs text-gray-500 underline">Clear</button>
        </div>
      )}
      {filteredListings && filteredListings.length > 0 ? (
        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredListings.map((l) => {
            const fromPrice =
              typeof l.min_price === "number"
                ? Number(l.min_price)
                : l.price != null
                ? Number(l.price)
                : null;

            return (
              <li
                key={l.id}
                className={`rounded-2xl border border-black/5 bg-white shadow-sm ${connecting?.id === l.id ? "" : "overflow-hidden"}`}
              >
                {l.images?.[0] && (
                  <Image
                    src={l.images[0]}
                    alt={`${l.brand ?? ""} ${l.perfume_name ?? ""}`}
                    width={800}
                    height={600}
                    className="w-full h-40 object-cover rounded-t-xl"
                  />
                )}
                <div className="p-4">
                  <label className="mb-2 flex w-fit items-center gap-2 text-xs text-gray-500">
                    <input
                      type="checkbox"
                      checked={selected.has(l.id)}
                      onChange={() => setSelected((p) => { const x = new Set(p); x.has(l.id) ? x.delete(l.id) : x.add(l.id); return x; })}
                      className="h-5 w-5"
                    />
                    Select
                  </label>
                  {l.status === "sold" && (
                    <span className="mb-2 inline-block rounded-full bg-gray-900 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                      Sold
                    </span>
                  )}
                  {l.status === "paused" && (
                    <span className="mb-2 inline-block rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
                      Paused: buyers can’t see it
                    </span>
                  )}
                  <div className="text-xs uppercase tracking-wide text-gray-500">
                    {l.brand}
                    {l.sub_brand ? ` • ${l.sub_brand}` : ""}
                  </div>
                  <h4 className="mt-1 font-semibold">{l.perfume_name}</h4>

                  {unknown.has(l.id) && (
                    <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50 p-3">
                      <p className="text-xs text-amber-900">This name is not in our perfume list, so buyers may miss it on the perfume’s page.</p>
                      {connecting?.id === l.id ? (
                        <div className="mt-2">
                          <PerfumeComboBox
                            label="Type the perfume name"
                            placeholder="For example, Nocturno"
                            value={connecting.value}
                            onChange={(value) => setConnecting({ id: l.id, value })}
                            onSelect={(perfume) => perfume && !connect.isPending && connect.mutate({ listing: l, perfume })}
                          />
                          <p className="mt-1.5 text-xs text-gray-600">Tap your perfume and your listing takes its name. Not there? Leave it as it is.</p>
                          <button type="button" onClick={() => setConnecting(null)} className="min-h-[36px] text-xs text-gray-600 underline">Cancel</button>
                        </div>
                      ) : (
                        <button type="button" onClick={() => setConnecting({ id: l.id, value: "" })} className="mt-2 min-h-[44px] w-full rounded-xl bg-[#1a1a1a] px-3 text-sm font-semibold text-white">Connect</button>
                      )}
                    </div>
                  )}

                  {timeAgo(l.created_at) && (
                    <div className="mt-0.5 text-xs text-gray-400">Posted {timeAgo(l.created_at)}</div>
                  )}

                  <div className="mt-2">
                    <span className="inline-block rounded-full bg-[#f8f7f3] px-2 py-1 text-xs capitalize">
                      {l.type === "intact" ? "full bottle" : l.type}
                    </span>
                  </div>

                  {/* The one thing a seller does most: record that something sold. Big, labelled, first. */}
                  <div className="mt-3 space-y-1.5">
                    {l.status === "paused" ? (
                      <button
                        type="button"
                        onClick={() => togglePaused.mutate({ id: l.id, paused: false })}
                        disabled={togglePaused.isPending}
                        className="min-h-[44px] w-full rounded-xl bg-emerald-700 px-3 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                      >
                        Resume selling
                      </button>
                    ) : l.type === "decant" && l.status !== "sold" ? (
                      <>
                        <button
                          type="button"
                          onClick={() => { setSaleFor(saleFor === l.id ? null : l.id); const o = [...(l.decant_options ?? [])].sort((a, b) => a.ml - b.ml)[0]; setSale({ ml: o ? String(o.ml) : "", qty: "1", price: o ? String(o.price) : "" }); }}
                          className="min-h-[44px] w-full rounded-xl bg-emerald-700 px-3 text-sm font-semibold text-white hover:bg-emerald-800"
                        >
                          Sold some? Record a sale
                        </button>
                        <button
                          type="button"
                          onClick={() => togglePaused.mutate({ id: l.id, paused: true })}
                          disabled={togglePaused.isPending}
                          className="min-h-[44px] w-full rounded-xl border border-black/15 bg-white px-3 text-sm font-semibold hover:bg-gray-50 disabled:opacity-50"
                        >
                          Not selling for now
                        </button>
                        <button
                          type="button"
                          onClick={() => window.confirm("Mark the whole decant listing as sold out? It stays visible as sold.") && toggleSold.mutate({ id: l.id, sold: true })}
                          disabled={toggleSold.isPending}
                          className="w-full py-1 text-xs text-gray-500 underline disabled:opacity-50"
                        >
                          Nothing left? Mark sold out
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => toggleSold.mutate({ id: l.id, sold: l.status !== "sold" })}
                        disabled={toggleSold.isPending}
                        className={`min-h-[44px] w-full rounded-xl px-3 text-sm font-semibold disabled:opacity-50 ${l.status === "sold" ? "border border-black/15 bg-white text-[#1a1a1a] hover:bg-gray-50" : "bg-emerald-700 text-white hover:bg-emerald-800"}`}
                      >
                        {l.status === "sold" ? "Not sold after all? Put it back on sale" : "I sold this"}
                      </button>
                    )}
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                    <button type="button" onClick={() => router.push(`/dashboard/listings/${l.id}`)} className="min-h-[36px] font-medium text-blue-700 hover:underline">Edit</button>
                    <button type="button" onClick={() => router.push(`/dashboard/listings?from=${l.id}`)} className="min-h-[36px] text-gray-700 hover:underline">Copy as new</button>
                    <button type="button" onClick={() => copyPost(l)} className="min-h-[36px] text-gray-700 hover:underline">Copy text for Facebook</button>
                    <button type="button" onClick={() => confirmAndDelete(l.id)} className="min-h-[36px] text-red-600 hover:underline">Delete</button>
                  </div>

                  {saleFor === l.id && (
                    <form
                      className="mt-3 space-y-2 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3"
                      onSubmit={(e) => { e.preventDefault(); logSale.mutate(l); }}
                    >
                      <p className="text-xs font-semibold text-emerald-900">Which size did you sell? This is private and feeds your profit numbers.</p>
                      <div className="flex flex-wrap gap-1.5">
                        {[...(l.decant_options ?? [])].sort((a, b) => a.ml - b.ml).map((o) => (
                          <button key={o.ml} type="button" onClick={() => setSale((x) => ({ ...x, ml: String(o.ml), price: String(o.price) }))}
                            className={`min-h-[36px] rounded-full border px-3 text-xs ${Number(sale.ml) === o.ml ? "border-emerald-700 bg-emerald-700 text-white" : "bg-white"}`}>
                            {o.ml} ml
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-2">
                        <label className="text-xs">Qty <input type="number" min={1} inputMode="numeric" value={sale.qty} onChange={(e) => setSale((x) => ({ ...x, qty: e.target.value }))} className="ml-1 w-14 rounded-lg border px-2 py-1.5" /></label>
                        <label className="text-xs">Each ৳ <input type="number" min={1} inputMode="numeric" value={sale.price} onChange={(e) => setSale((x) => ({ ...x, price: e.target.value }))} className="ml-1 w-24 rounded-lg border px-2 py-1.5" /></label>
                        <button type="submit" disabled={logSale.isPending} className="rounded-full bg-emerald-700 px-3 py-1.5 text-xs text-white">Save</button>
                      </div>
                    </form>
                  )}

                  {l.type !== "decant" ? (
                    <div className="mt-2 text-sm text-gray-700">
                      {l.type === "intact" && l.bottle_size_ml && (
                        <div>Bottle: {l.bottle_size_ml} ml</div>
                      )}
                      {l.type === "partial" && l.partial_left_ml && (
                        <div>Left: {l.partial_left_ml} ml</div>
                      )}
                      {typeof fromPrice === "number" && !Number.isNaN(fromPrice) && (
                        editingPrice?.id === l.id ? (
                          <form
                            className="mt-1 flex items-center gap-2"
                            onSubmit={(e) => { e.preventDefault(); const v = Number(editingPrice.value); if (v > 0) savePrice.mutate({ id: l.id, price: v }); }}
                          >
                            <input autoFocus type="number" inputMode="numeric" min={1} value={editingPrice.value} onChange={(e) => setEditingPrice({ id: l.id, value: e.target.value })} aria-label="New price" className="w-28 rounded-lg border px-2 py-1.5" />
                            <button type="submit" disabled={savePrice.isPending} className="rounded-full bg-[#1a1a1a] px-3 py-1.5 text-xs text-white">Save</button>
                            <button type="button" onClick={() => setEditingPrice(null)} className="text-xs text-gray-500 underline">Cancel</button>
                          </form>
                        ) : (
                          <button type="button" onClick={() => setEditingPrice({ id: l.id, value: String(fromPrice) })} title="Tap to change price" className="mt-1 font-medium underline decoration-dotted underline-offset-4">
                            {formatTaka(fromPrice)} <span className="text-xs font-normal text-gray-400">edit</span>
                          </button>
                        )
                      )}
                      <MarginTag l={l} cost={costs[l.id]} recipe={recipe} />
                    </div>
                  ) : (
                    <>
                      <DecantBlock
                        options={l.decant_options ?? undefined}
                        fromPrice={fromPrice}
                      />
                      <MarginTag l={l} cost={costs[l.id]} recipe={recipe} />
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        searchTerm || staleOnly ? (
          <div className="rounded-xl border border-black/5 bg-white p-6 text-sm text-gray-600">
            {searchTerm ? `No listings found matching “${searchTerm}”.` : "Nothing is older than 14 days. Your shop is fresh."}
          </div>
        ) : (
          <div className="rounded-2xl border border-black/5 bg-white p-6">
            <h3 className="font-serif text-xl font-semibold">Let&apos;s put your first perfume on sale</h3>
            <p className="mt-1 text-sm text-gray-600">Pick the one that fits you. You can always do the other later.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Link href="/dashboard/listings?new=1" className="rounded-xl border-2 border-[#1a1a1a] p-4 hover:bg-[#f8f7f3]">
                <span className="block font-semibold">I have one or two perfumes</span>
                <span className="mt-1 block text-sm text-gray-600">Add them one at a time. About a minute each.</span>
              </Link>
              <Link href="/dashboard/listings/import" className="rounded-xl border border-black/15 p-4 hover:bg-[#f8f7f3]">
                <span className="block font-semibold">I have a whole list</span>
                <span className="mt-1 block text-sm text-gray-600">Paste it from WhatsApp, Facebook or Excel and add them all together.</span>
              </Link>
            </div>
          </div>
        )
      )}
    </div>
  );
};

// 🧩 Subcomponent for decant listings
function DecantBlock({
  options,
  fromPrice,
}: {
  options?: { ml: number; price: number }[];
  fromPrice: number | null;
}) {
  const [open, setOpen] = useState(false);
  const sorted = useMemo(
    () => [...(options ?? [])].sort((a, b) => a.ml - b.ml),
    [options]
  );
  const inline = sorted.slice(0, 3);
  const remaining = sorted.length - inline.length;

  return (
    <div className="mt-2 text-sm text-gray-700 relative">
      {typeof fromPrice === "number" && !Number.isNaN(fromPrice) && (
        <div>
          From <span className="font-medium">{formatTaka(fromPrice)}</span>
        </div>
      )}

      {Array.isArray(options) && options.length > 0 ? (
        <>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {inline.map((d, idx) => (
              <span
                key={idx}
                className="inline-flex items-center rounded-full border border-[#d4af37]/40 bg-[#fff6dc] px-2.5 py-1 text-[11px] text-[#6b5600]"
              >
                {d.ml} ml • {formatTaka(d.price)}
              </span>
            ))}
            {remaining > 0 && (
              <button
                type="button"
                onClick={() => setOpen(true)}
                className="inline-flex items-center rounded-full border border-black/10 bg-white/80 px-2.5 py-1 text-[11px] hover:bg-[#f7f3e6]"
              >
                +{remaining} more
              </button>
            )}
          </div>

          {open && (
            <div className="fixed inset-0 z-50 flex items-center justify-center">
              <div
                onClick={() => setOpen(false)}
                className="absolute inset-0 bg-black/40 backdrop-blur-sm"
              />
              <div className="relative z-10 w-80 max-h-[70vh] overflow-auto rounded-2xl bg-white p-4 shadow-2xl">
                <h4 className="mb-2 text-sm font-semibold text-[#1a1a1a]">
                  All decant sizes
                </h4>
                <div className="divide-y divide-gray-100">
                  {sorted.map((o, i) => {
                    const ppm = o.price / Math.max(1, o.ml);
                    return (
                      <div
                        key={i}
                        className="flex items-center justify-between py-2 text-sm"
                      >
                        <span>{o.ml} ml</span>
                        <span>
                          {formatTaka(o.price)}{" "}
                          <span className="text-gray-500 text-xs">
                            ({formatTaka(ppm)}/ml)
                          </span>
                        </span>
                      </div>
                    );
                  })}
                </div>
                <button
                  onClick={() => setOpen(false)}
                  className="mt-4 w-full rounded-full bg-[#d4af37] px-4 py-2 text-sm text-white hover:bg-[#c39a2e]"
                >
                  Close
                </button>
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="mt-2">No decant sizes listed</div>
      )}
    </div>
  );
}

// Private to the seller: shows profit once a cost is on file.
function MarginTag({ l, cost, recipe }: { l: Listing; cost?: { cost_total: number; cost_bottle_ml: number | null }; recipe: CostRecipe | null }) {
  const m = listingMargin(l, cost, recipe);
  if (!m) return null;
  const good = m.profit >= 0;
  return (
    <div className={`mt-1 text-xs font-medium ${good ? "text-emerald-700" : "text-red-600"}`} title="Only you can see this">
      {good ? "Profit" : "Loss"} {formatTaka(Math.abs(m.profit))} · {m.marginPct.toFixed(0)}% margin
    </div>
  );
}
