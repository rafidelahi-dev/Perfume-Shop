"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { countDrafts } from "@/lib/queries/sellerTools";
import { useSessionUserId } from "@/lib/hooks/useSessionUserId";
import ListingForm from "./listingComponents/ListingForm";
import { ListingGrid } from "./listingComponents/ListingGrid";

function Inner() {
  const params = useSearchParams();
  // deep links from the dashboard ("?type=", duplicate "?from=") open the form straight away
  const [showForm, setShowForm] = useState(!!(params.get("type") || params.get("from") || params.get("new")));
  useEffect(() => { if (params.get("new")) setShowForm(true); }, [params]);
  const [searchTerm, setSearchTerm] = useState("");
  const staleOnly = params.get("filter") === "stale";
  const userId = useSessionUserId();
  const { data: drafts = 0 } = useQuery({ queryKey: ["draft-count", userId], queryFn: countDrafts, enabled: !!userId });

  return (
    <section>
      <div className="mb-6 mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between md:mt-12">
        <div className="w-full sm:max-w-md">
          <h2 className="text-lg font-semibold sm:text-2xl">My Listings</h2>
          <p className="mt-1 text-[11px] text-gray-600 sm:text-xs">
            Everything you sell lives here and shows up in Sell Posts for buyers to contact you.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setShowForm(!showForm)}
            className="min-h-[44px] rounded-xl bg-[#1a1a1a] px-5 text-sm font-medium text-[#f8f7f3] transition-opacity hover:opacity-90"
          >
            {showForm ? "Close form" : "+ Add listing"}
          </button>
          <Link
            href="/dashboard/listings/import"
            className="inline-flex min-h-[44px] items-center rounded-xl border border-[#d4af37] bg-[#fffaf0] px-5 text-sm font-medium text-[#6b5600] hover:bg-[#fff2cf]"
          >
            Add many at once
          </Link>
        </div>
      </div>

      {drafts > 0 && (
        <Link href="/dashboard/listings/import" className="mb-4 block rounded-xl border border-[#d4af37]/40 bg-[#fffaf0] p-3 text-sm text-[#6b5600] hover:bg-[#fff2cf]">
          <span className="font-semibold">{drafts} draft{drafts === 1 ? "" : "s"} waiting.</span> Add photos and publish them →
        </Link>
      )}

      {showForm && <ListingForm onPosted={() => setShowForm(false)} />}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <input
          type="search"
          placeholder="Search your listings…"
          aria-label="Search your listings"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full rounded-xl border border-black/10 bg-white px-4 py-2 focus:outline-none focus:ring-2 focus:ring-black/20 md:w-1/2"
        />
        {staleOnly && (
          <Link href="/dashboard/listings" className="rounded-full bg-amber-100 px-3 py-1.5 text-xs font-medium text-amber-900">
            Showing listings older than 14 days · show all ✕
          </Link>
        )}
      </div>

      <ListingGrid searchTerm={searchTerm} staleOnly={staleOnly} />
    </section>
  );
}

export default function MyListingsPage() {
  return (
    <Suspense fallback={null}>
      <Inner />
    </Suspense>
  );
}
