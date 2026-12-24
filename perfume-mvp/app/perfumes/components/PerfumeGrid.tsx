"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import CardImage from "./CardImage";
import DecantOptions from "./DecantOptions";
import DecantDial from "./DecantDial";
import { supabase } from "@/lib/supabaseClient";
import { BadgeCheck } from "lucide-react";
import type { PerfumeListing } from "@/types/perfume";
import { isPostedWithin, pricePerMl, timeAgo } from "@/lib/listingUtils";


type PerfumeGridProps = {
 perfumes: PerfumeListing[];
 isLoading: boolean;
  error: unknown | null;
};

// Switch to false to go back to the old "5 ml • TK335" chips instead of the slide-to-pick dial.
const DECANT_DIAL = true;

// ✅ Use min_price for decants; otherwise normal price
function effectivePrice(p: PerfumeListing) {
  if ((p.type ?? "").toLowerCase() === "decant" && p.min_price != null) {
    return Number(p.min_price);
  }
  return Number(p.price ?? NaN);
}

// ✅ Badge text under price
function typeBadge(p: PerfumeListing) {
  const t = (p.type ?? "").toLowerCase();
  if (t === "decant")
    return p.decant_options ? `Decant • Various Sizes` : "Decant"; // Changed badge text to reflect DecantOptions usage
  if (t === "partial")
    return p.partial_left_ml
      ? `Partial • ${p.partial_left_ml} ml left`
      : "Partial";
  if (t === "intact") return "Intact";
  return null;
}

async function registerPerfumeClick(perfumeId?: string | null) {

  if (!perfumeId) {
    console.warn("⚠️ No perfumeId provided — click not counted.");
    return;
  }

  try {
    const { error } = await supabase.rpc("increment_perfume_click", {
      p_perfume_id: perfumeId,
    });
    if (error) {
      console.warn("increment_perfume_click failed:", error.message);
    }

  } catch (err) {
    console.error("🔥 Unexpected error (network or client):", err);
  }
}


// -----------------------------
// Component
// -----------------------------
export default function PerfumeGrid({
  perfumes,
  isLoading,
  error,
}: PerfumeGridProps) {
  // The served page can be older than the visitor's clock, so time labels wait for the browser.
  const inBrowser = useSyncExternalStore(() => () => {}, () => true, () => false);

  if (error)
  { 
    const message = error instanceof Error ? error.message : "Failed to load perfumes";
    return (
        <div className="text-center mt-12 p-6 bg-red-50 border border-red-200 rounded-xl">
            <p className="text-red-700 font-medium">Error loading listings:</p>
            <p className="text-sm text-red-600 italic">{message}</p>
        </div>
    );
  }

  if (isLoading)
    return (
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="aspect-[3/4] animate-pulse rounded-2xl bg-[#f5f1e8]"
          ></div>
        ))}
      </div>
    );

  if (!perfumes.length)
    return (
      <p className="text-center text-gray-500 mt-12 italic font-light">
        No perfumes found matching your filters.
      </p>
    );

    


  return (
    <ul className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
      {perfumes.map((p) => {
        const priceToShow = effectivePrice(p);
        const badge = typeBadge(p);
        const sold = p.status === "sold";
        const isNew = inBrowser && !sold && isPostedWithin(p.created_at, 24);
        const ppm = pricePerMl(p);
        const posted = inBrowser ? timeAgo(p.created_at) : null;

        return (
          <li key={p.id}>
            <div className={`relative block group rounded-2xl border border-black/5 bg-white shadow-sm overflow-hidden transition-all duration-300 hover:shadow-xl hover:border-[#d4af37]/30 ${sold ? "opacity-70" : ""}`}>
              {/* stretched link: the whole card opens the post, except the dial which sits above it */}
              <Link
                href={`/perfumes/${p?.profiles?.username}/${p.id}`}
                onClick={() => registerPerfumeClick(p.perfume_id)}
                aria-label={`${p.brand ?? ""} ${p.perfume_name ?? ""}`.trim()}
                className="absolute inset-0 z-10 rounded-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#d4af37]"
              />
              {/* ---------------- Image ---------------- */}
              <div className="aspect-[3/4] relative bg-[#f9f6ef] overflow-hidden pointer-events-none">
                <CardImage
                  images={Array.isArray(p.images) ? p.images : []}
                  alt={p.perfume_name || "Perfume"}
                  sold={sold}
                />
                {isNew && (
                  <span className="absolute left-2 top-2 rounded-full bg-[#d4af37] px-2.5 py-1 text-[11px] font-semibold text-[#1a1a1a] shadow">
                    New
                  </span>
                )}
                {sold && (
                  <span className="absolute inset-0 flex items-center justify-center bg-black/35">
                    <span className="rotate-[-8deg] rounded-md border-2 border-white px-4 py-1 text-lg font-bold uppercase tracking-widest text-white">
                      Sold
                    </span>
                  </span>
                )}
              </div>

              {/* ---------------- Content ---------------- */}
              <div className="p-4 pointer-events-none">
                {/* Brand */}
                <p className="text-xs uppercase tracking-wider font-medium text-gray-500 truncate mb-1">
                  {p.brand} {p.sub_brand && <span className="text-[#d4af37]"> • </span>} {p.sub_brand}
                </p>

                {/* Perfume Name - Serif Font */}
                <h3 className="text-xl font-serif font-semibold leading-tight text-[#1a1a1a] truncate group-hover:text-[#d4af37] transition">
                  {p.perfume_name}
                </h3>

                {/* Price & Type */}
                {(() => {
                  const isDecant = (p.type ?? "").toLowerCase() === "decant";
                  const dialOpts = (Array.isArray(p.decant_options) ? p.decant_options : [])
                    .filter((o) => o && Number(o.ml) > 0 && Number(o.price) > 0)
                    .map((o) => ({ ml: Number(o.ml), price: Number(o.price) }));
                  if (DECANT_DIAL && isDecant && !sold && dialOpts.length > 0) return <DecantDial options={dialOpts} />;
                  return (
                    <div className="mt-2">
                      <p className="text-[#1a1a1a] font-bold text-lg tabular-nums">
                        {Number.isFinite(priceToShow) ? `৳${priceToShow.toLocaleString("en-US", { maximumFractionDigits: 2 })}` : "—"}
                      </p>
                      {/* per-ml only for partials and decants (never a full bottle); pricePerMl already returns null for intact */}
                      {ppm != null && !sold && <p className="text-xs text-[#8a6d00]">≈ ৳{ppm.toFixed(0)}/ml</p>}
                      {badge && !isDecant && (
                        <span className="mt-1 inline-block text-[11px] rounded-full bg-[#f9f6ef] border border-gray-100 px-2.5 py-0.5 text-[#555] font-medium">{badge}</span>
                      )}
                      {isDecant && dialOpts.length > 0 && <DecantOptions options={dialOpts} maxInline={3} />}
                    </div>
                  );
                })()}

                {/* Seller Info */}
                {p.profiles && (
                  <p className="mt-3 flex items-center justify-between gap-2 border-t border-gray-50/50 pt-3 text-xs text-gray-500">
                    <span className="flex min-w-0 items-center gap-1">
                      <span className="truncate font-semibold text-[#1a1a1a]">
                        {p.profiles.display_name ?? p.profiles.username}
                      </span>
                      {p.profiles.phone_verified && (
                        <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-[#8a6d00]" aria-label="Phone verified seller" />
                      )}
                    </span>
                    {posted && <span className="shrink-0">{posted}</span>}
                  </p>
                )}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}