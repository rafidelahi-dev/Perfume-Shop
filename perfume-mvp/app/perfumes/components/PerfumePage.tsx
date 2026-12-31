"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabaseClient";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import PerfumeGrid from "../components/PerfumeGrid";
import { useUiStore } from "@/stores/useUiStore";
import { Sparkles, Filter, X, Search } from "lucide-react";
import type { PerfumeListing, SellerProfile } from "@/types/perfume";
import { useSearchParams } from "next/navigation";
import NotifyMeCard from "@/components/engagement/NotifyMeCard";
import { effectivePrice, isPostedWithin, pricePerMl } from "@/lib/listingUtils";


type RawListing = Omit<PerfumeListing, "profiles"> & {
  profiles?: SellerProfile[] | SellerProfile | null;
};

async function fetchPerfumes(): Promise<PerfumeListing[]> {
  const { data, error } = await supabase
    .from("listings")
    .select(`
      id,
      perfume_id,
      brand,
      perfume_name,
      sub_brand,
      price,
      min_price,
      type,
      bottle_size_ml,
      partial_left_ml,
      decant_options,
      images,
      created_at,
      status,
      profiles:profiles!inner (
        id,
        username,
        display_name,
        avatar_url,
        phone_verified,
        contact_number,
        messenger_link,
        whatsapp_number
    )
    `)
    .eq("is_hidden", false)
    .neq("status", "paused")
    .order("created_at", { ascending: false });

  if (error) throw error;

  const rows = (data as RawListing[]) ?? [];

  return rows.map((l) => ({
    ...l,
    profiles: Array.isArray(l.profiles) ? l.profiles[0] ?? null : l.profiles ?? null,
  }));
}

/** Its own component so only this waits for the browser; the listings stay in the served HTML. */
function UrlFilters() {
  const params = useSearchParams();
  const setFilters = useUiStore((s) => s.setFilters);

  useEffect(() => {
    const qParam = params.get("q") ?? "";
    const brandParam = params.get("brand") ?? "";

    // If there are no params in the URL, don't touch the current filters.
    if (!qParam && !brandParam) return;

    setFilters({
      q: qParam,
      brand: brandParam,
    });
  }, [params, setFilters]);

  return null;
}

export default function PerfumesPage({ initialListings }: { initialListings?: PerfumeListing[] }) {
  const { data: listings = [], isLoading, error } = useQuery({
    queryKey: ["perfumes"],
    queryFn: fetchPerfumes,
    initialData: initialListings,
  });

  const isOpen = useUiStore((s) => s.isFilterOpen);
  const toggle = useUiStore((s) => s.toggleFilter);
  const filters = useUiStore((s) => s.filters);
  const setFilters = useUiStore((s) => s.setFilters);
  const reset = useUiStore((s) => s.resetFilters);
  const [newOnly, setNewOnly] = useState(false);
  const [sort, setSort] = useState<"newest" | "price_asc" | "ppm_asc">("newest");

  const filteredPerfumes = useMemo(() => {
  const min = filters.priceMin ?? -Infinity;
  const max = filters.priceMax ?? +Infinity;
  const typeSet = new Set((filters.types ?? []).map(t => t.toLowerCase()));

  const matched = listings.filter((item) => {
    if (newOnly && !isPostedWithin(item.created_at, 24)) return false;
    const brandMatch = filters.brand
      ? item.brand?.trim().toLowerCase().includes(filters.brand.trim().toLowerCase())
      : true;

    const searchTarget = `${item.perfume_name ?? ""} ${item.sub_brand ?? ""} ${item.brand ?? ""}`.toLowerCase();
    const searchMatch = filters.q ? searchTarget.includes(filters.q.toLowerCase()) : true;

    // type filter: if none selected => all pass; else must include
    const typeVal = (item.type ?? "").toLowerCase();
    const typeMatch = typeSet.size === 0 ? true : typeSet.has(typeVal);

    // price filter: use effective price (min_price for decants, otherwise price)
    const p = effectivePrice(item);
    const priceMatch = !Number.isNaN(p) && p >= min && p <= max;

    return brandMatch && searchMatch && typeMatch && priceMatch;
  });

  const time = (l: PerfumeListing) => new Date(l.created_at ?? 0).getTime();
  const key = (l: PerfumeListing) =>
    sort === "price_asc" ? effectivePrice(l) : sort === "ppm_asc" ? pricePerMl(l) ?? Infinity : -time(l);

  // Sold posts stay visible (the feed looks alive) but always sink below available ones.
  return [...matched].sort((a, b) => {
    const sa = a.status === "sold" ? 1 : 0;
    const sb = b.status === "sold" ? 1 : 0;
    if (sa !== sb) return sa - sb;
    const ka = key(a);
    const kb = key(b);
    return (Number.isNaN(ka) ? Infinity : ka) - (Number.isNaN(kb) ? Infinity : kb);
  });
}, [listings, newOnly, sort, filters.brand, filters.q, filters.priceMin, filters.priceMax, filters.types]);

  const availableCount = filteredPerfumes.filter((l) => l.status !== "sold").length;
  const types = filters.types ?? [];
  const chipsAreDefault =
    !newOnly && types.length === 0 && filters.priceMin === null && filters.priceMax === null;

  const chips: { label: string; active: boolean; onClick: () => void }[] = [
    {
      label: "All",
      active: chipsAreDefault,
      onClick: () => {
        setNewOnly(false);
        setFilters({ types: [], priceMin: null, priceMax: null });
      },
    },
    { label: "New today", active: newOnly, onClick: () => setNewOnly((v) => !v) },
    ...(["decant", "partial", "intact"] as const).map((t) => ({
      label: t === "decant" ? "Decants" : t === "partial" ? "Partials" : "Full bottle",
      active: types.length === 1 && types[0] === t,
      onClick: () => setFilters({ types: types.length === 1 && types[0] === t ? [] : [t] }),
    })),
    ...[1000, 3000].map((max) => ({
      label: `Under ৳${max.toLocaleString("en-US")}`,
      active: filters.priceMin === null && filters.priceMax === max,
      onClick: () =>
        setFilters(
          filters.priceMax === max ? { priceMin: null, priceMax: null } : { priceMin: null, priceMax: max }
        ),
    })),
  ];

  const hasActiveFilters =
    Boolean(filters.brand) ||
    filters.priceMin !== null ||
    filters.priceMax !== null ||
    (filters.types?.length ?? 0) > 0 ||
    Boolean(filters.q);

  return (
    <div className="min-h-screen">
      <Suspense fallback={null}>
        <UrlFilters />
      </Suspense>
      <Header />

      {/* Hero */}
      <section className="relative w-full bg-gradient-to-br from-[#f9f6ef] via-[#f5f1e8] to-[#efe9dc] py-16">
        <div className="mx-auto max-w-7xl px-4">
          <h1 className="text-center text-4xl md:text-5xl font-semibold tracking-tight text-[#111]">
            Discover your{" "}
            <span className="text-[#d4af37]">signature scent</span>
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-center text-[#444]">
            Explore fragrances listed by our community of perfume lovers.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-3xl -mt-10 px-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-black/30" />
          <input
            className="w-full rounded-2xl border border-black/10 bg-white/90 px-12 py-4 shadow-sm outline-none ring-2 ring-transparent transition focus:border-[#d4af37] focus:ring-[#d4af37]/20"
            placeholder="Search perfumes by name, brand, or sub-brand..."
            value={filters.q}
            onChange={(e) => setFilters({ q: e.target.value })}
          />
        </div>
      </div>

      {/* Quick filter chips: one tap, no dropdowns */}
      <div className="mx-auto mt-5 max-w-3xl px-4">
        <div
          role="group"
          aria-label="Quick filters"
          className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:flex-wrap sm:justify-center sm:px-0"
        >
          {chips.map((c) => (
            <button
              key={c.label}
              type="button"
              onClick={c.onClick}
              aria-pressed={c.active}
              className={`min-h-[40px] shrink-0 rounded-full border px-4 text-sm font-medium transition ${
                c.active
                  ? "border-[#1a1a1a] bg-[#1a1a1a] text-white"
                  : "border-black/10 bg-white text-[#1a1a1a] hover:border-[#d4af37] hover:bg-[#fffaf0]"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {/* Filters */}
      <div className="mx-auto max-w-[110rem] px-4 py-10">
        <div className="mb-8 flex flex-col items-start justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <h2 className="mb-1 text-3xl font-light text-[#1a1a1a]">
              Perfume Collection
            </h2>
            <p className="text-[#666]">
              Browse, compare, and discover new fragrances
            </p>
          </div>

          <div className="flex w-full flex-wrap items-center gap-3 lg:w-auto">
          <label className="sr-only" htmlFor="feed-sort">Sort posts</label>
          <select
            id="feed-sort"
            value={sort}
            onChange={(e) => setSort(e.target.value as typeof sort)}
            className="min-h-[44px] rounded-full border border-black/10 bg-white px-4 text-sm text-[#1a1a1a] outline-none focus:border-[#d4af37]"
          >
            <option value="newest">Newest first</option>
            <option value="price_asc">Price: low to high</option>
            <option value="ppm_asc">Cheapest per ml</option>
          </select>
          <button
            onClick={toggle}
            className={`flex items-center gap-2 rounded-full px-6 py-3 text-sm font-medium transition-all ${
              isOpen
                ? "bg-[#1a1a1a] text-[#f9f6ef] shadow"
                : "border border-black/10 bg-[#fffdf7]/80 text-[#1a1a1a] hover:bg-[#f2eee4]"
            }`}
          >
            <Filter className="h-5 w-5" />
            {isOpen ? "Hide Filters" : "Show Filters"}
          </button>
          </div>
        </div>

        {isOpen && (
          <div className="mb-10 rounded-3xl border border-black/5 bg-[#fffdf7]/80 p-6 shadow-sm">
            <div className="mb-6 flex items-center justify-between">
              <h3 className="text-xl font-light text-[#1a1a1a]">
                Refine your search
              </h3>
              <button
                onClick={reset}
                className="flex items-center gap-2 text-[#666] hover:text-[#1a1a1a]"
              >
                <X className="h-4 w-4" />
                Reset all
              </button>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
              {/* Brand */}
              <div className="relative">
                <label className="mb-2 block text-sm font-medium text-[#1a1a1a]">
                  Brand
                </label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-black/30" />
                  <input
                    className="w-full rounded-2xl border border-black/10 bg-white/90 px-12 py-3 outline-none ring-2 ring-transparent transition focus:border-[#d4af37] focus:ring-[#d4af37]/20"
                    placeholder="e.g., Dior, Chanel"
                    value={filters.brand}
                    onChange={(e) =>
                      setFilters({ brand: e.target.value })
                    }
                  />
                </div>
              </div>
              {/* Price Range */}
              <div>
                <label className="mb-2 block text-sm font-medium text-[#1a1a1a]">
                  Price Range (TK)
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="number"
                    placeholder="Min"
                    value={filters.priceMin ?? ""}
                    onChange={(e) =>
                      setFilters({
                        priceMin: e.target.value === "" ? null : Number(e.target.value),
                      })
                    }
                    className="w-full rounded-2xl border border-black/10 bg-white/90 px-4 py-3 outline-none ring-2 ring-transparent transition focus:border-[#d4af37] focus:ring-[#d4af37]/20"
                  />
                  <span className="text-[#888]">–</span>
                  <input
                    type="number"
                    placeholder="Max"
                    value={filters.priceMax ?? ""}
                    onChange={(e) =>
                      setFilters({
                        priceMax: e.target.value === "" ? null : Number(e.target.value),
                      })
                    }
                    className="w-full rounded-2xl border border-black/10 bg-white/90 px-4 py-3 outline-none ring-2 ring-transparent transition focus:border-[#d4af37] focus:ring-[#d4af37]/20"
                  />
                </div>

                {/* Quick presets */}
                <div className="mt-2 flex flex-wrap gap-2">
                  {[
                    { label: "Under TK500", min: null, max: 500 },
                    { label: "TK500–1500", min: 500, max: 1500 },
                    { label: "TK1500–5000", min: 1500, max: 5000 },
                    { label: "Over TK5000", min: 5000, max: null },
                  ].map((p) => (
                    <button
                      key={p.label}
                      onClick={() => setFilters({ priceMin: p.min, priceMax: p.max })}
                      className="rounded-full border border-[#d4af37]/30 bg-[#fffaf2] px-3 py-1 text-xs hover:bg-[#f7eeda]"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
              {/* Listing type */}
              <div>
                <label className="mb-2 block text-sm font-medium text-[#1a1a1a]">Listing type</label>
                <div className="flex flex-wrap gap-2">
                  {["intact", "partial", "decant"].map((t) => {
                    const active = (filters.types ?? []).includes(t);
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => {
                          const set = new Set(filters.types ?? []);
                          if (active) {
                            set.delete(t);
                          } else {
                            set.add(t);
                          }
                          setFilters({ types: Array.from(set) });
                        }}
                        className={`rounded-full px-3 py-1 text-xs border ${
                          active
                            ? "border-[#d4af37] bg-[#fff6dc] text-[#1a1a1a]"
                            : "border-[#d4af37]/30 bg-[#fffaf2] hover:bg-[#f7eeda]"
                        }`}
                      >
                        {t.charAt(0).toUpperCase() + t.slice(1)}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Active Filter Tags */}
            {hasActiveFilters ? (
              <div className="mt-6 border-t border-black/5 pt-6">
                <div className="flex flex-wrap gap-2">
                  {filters.brand && (
                    <span className="inline-flex items-center gap-2 rounded-full border border-[#d4af37]/30 bg-[#d4af37]/10 px-4 py-2 text-sm">
                      Brand: {filters.brand}
                      <button
                        onClick={() => setFilters({ brand: "" })}
                        className="hover:text-[#d4af37]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </span>
                  )}

                  {(filters.priceMin !== null || filters.priceMax !== null) && (
                    <span className="inline-flex items-center gap-2 rounded-full border border-[#d4af37]/30 bg-[#d4af37]/10 px-4 py-2 text-sm">
                      Price: TK{filters.priceMin ?? 0} – TK{filters.priceMax ?? "∞"}
                      <button
                        onClick={() =>
                          setFilters({ priceMin: null, priceMax: null })
                        }
                        className="hover:text-[#d4af37]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </span>
                  )}

                  {(filters.types?.length ?? 0) > 0 && (
                    <span className="inline-flex items-center gap-2 rounded-full border border-[#d4af37]/30 bg-[#d4af37]/10 px-4 py-2 text-sm">
                      Type: {(filters.types ?? [])
                        .map((t) => t[0].toUpperCase() + t.slice(1))
                        .join(", ")}
                      <button
                        onClick={() => setFilters({ types: [] })}
                        className="hover:text-[#d4af37]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </span>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        )}

        {/* Perfume Results */}
        <PerfumeGrid
          perfumes={filteredPerfumes}
          isLoading={isLoading}
          error={error}
        />
        {!isLoading && !error && availableCount === 0 && filters.q.trim() && (
          <NotifyMeCard query={filters.q} />
        )}
      </div>
      <Footer />
    </div>
  );
}
