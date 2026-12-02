"use client";

// components/TrendingSection.tsx
import { useState } from "react";
import Link from "next/link";
import "../app/globals.css";
import { supabase } from "@/lib/supabaseClient";
import { useQuery } from "@tanstack/react-query";
import TrendingRail from "./TrendingRail";
import TrendingBrands from "./TrendingBrands";

type PerfumeScoreRow = {
  id: string;
  brand: string | null;
  perfume_name: string;
  sub_brand?: string | null;
  min_price: number | null;
  representative_images: string[] | null;
  click_score: number | null;
  last_clicked_at: string | null;
}

type TabType = "now" | "week" | "month" | "brands";

type TrendingSectionProps = {
  initialPerfumes?: PerfumeScoreRow[];
};

// --- DATA FETCHING (PRESERVED) ---
async function fetchTrendingPerfumes(): Promise<PerfumeScoreRow[]>{
  const { data, error} = await supabase
  .from("perfume_score")
  .select("id, brand, perfume_name, sub_brand, min_price, representative_images, click_score, last_clicked_at")
  .order("click_score", {ascending: false})
  .order("last_clicked_at", {ascending: false})
  .limit(5);

  if(error) throw error;
  return data ?? []
}

async function fetchTrendingWeek() {
  const { data, error } = await supabase
    .from("perfume_score")
    .select("*")
    .gte("last_clicked_at", new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString())
    .order("click_score", { ascending: false })
    .limit(5);

  if (error) throw error;
  return data;
}

async function fetchTrendingMonth() {
  const startOfMonth = new Date();
  startOfMonth.setDate(1);

  const { data, error } = await supabase
    .from("perfume_score")
    .select("*")
    .gte("last_clicked_at", startOfMonth.toISOString())
    .order("click_score", { ascending: false })
    .limit(10);

  if (error) throw error;
  return data;
}

async function fetchTrendingBrands() {
  const { data, error } = await supabase
    .rpc("get_trending_brands")
    .limit(9);

  if (error) throw error;
  return data;
}

export default function TrendingSection({ initialPerfumes }: TrendingSectionProps) {
    const [tab, setTab] = useState<TabType>("now");
    const { data: perfumes = [], isLoading, error } = useQuery({
        queryKey: ['trendingPerfumes'],
        queryFn: fetchTrendingPerfumes,
        staleTime: 60_000,
        initialData: initialPerfumes,
    })

    // Lazy tabs: only fetch a tab's data once the user opens it
    const { data: week = [] } = useQuery({
        queryKey: ["trending-week"],
        queryFn: fetchTrendingWeek,
        enabled: tab === "week",
        staleTime: 60_000,
    });

    const { data: month = [] } = useQuery({
        queryKey: ["trending-month"],
        queryFn: fetchTrendingMonth,
        enabled: tab === "month",
        staleTime: 60_000,
    });

    const { data: brands = [] } = useQuery({
        queryKey: ["trendingBrands"],
        queryFn: fetchTrendingBrands,
        enabled: tab === "brands",
        staleTime: 60_000,
    });

    return (
        <section className="py-14 sm:py-20 px-6 sm:px-12 bg-[#141414]">
            <div className="mx-auto">
                
                {/* Header & Tabs Container */}
                <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-8 mb-8">
                    <div>
                        <h2 className="text-3xl md:text-4xl font-serif text-white mb-3">
                            Trending Collections
                        </h2>
                        <p className="text-white/60 font-light max-w-md">
                            Discover the scents captivating our community this season.
                        </p>
                    </div>

                    {/* Modern Pill Tabs */}
                    <div className="flex bg-white/10 p-1.5 rounded-full overflow-x-auto tab-scroll max-w-full">
                        {[
                            { key: "now", label: "Today" },
                            { key: "week", label: "This Week" },
                            { key: "month", label: "This Month" },
                            { key: "brands", label: "Brands" },
                        ].map((t) => (
                            <button
                                key={t.key}
                                onClick={() => setTab(t.key as TabType)}
                                className={`px-6 py-2 rounded-full text-sm font-medium transition-all duration-300 whitespace-nowrap ${
                                    tab === t.key
                                    ? "bg-[#d4af37] text-[#1a1a1a] shadow-sm"
                                    : "text-white/60 hover:text-white"
                                }`}
                            >
                                {t.label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Content Area */}
                <div className="min-h-[400px]">
                    {isLoading && (
                        <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-4 gap-8">
                            {Array.from({ length: 4 }).map((_, i) => (
                                <div key={i} className="h-96 rounded-2xl bg-white/10 animate-pulse" />
                            ))}
                        </div>
                    )}

                    {error && !isLoading && (
                        <div className="w-full h-40 flex items-center justify-center border border-red-100 bg-red-50 rounded-lg">
                            <p className="text-red-600">Failed to load trending data.</p>
                        </div>
                    )}

                    {!isLoading && !error && perfumes.length === 0 && (
                        <p className="text-center text-white/50 py-20">
                            No trending data yet. Be the first to explore!
                        </p>
                    )}
                    
                    {!isLoading && (
                        <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                            {tab === "now" && <TrendingRail perfumes={perfumes} />}
                            {tab === "week" && <TrendingRail perfumes={week} />}
                            {tab === "month" && <TrendingRail perfumes={month} />}
                            {tab === "brands" && <TrendingBrands brands={brands} />}
                        </div>
                    )}
                </div>

                <div className="mt-12 text-center">
                    <Link
                        href="/perfumes"
                        className="inline-flex items-center gap-2 text-sm font-medium text-white hover:text-[#d4af37] transition-colors border-b border-white/60 hover:border-[#d4af37] pb-0.5"
                    >
                        View Full Collection <span>→</span>
                    </Link>
                </div>
            </div>
        </section>
    )
}