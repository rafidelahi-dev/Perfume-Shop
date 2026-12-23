import { cache } from "react";
import { createClient } from "@supabase/supabase-js";

export function createPublicSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}

export type PerfumeProfile = {
  id: string;
  slug: string;
  name: string;
  brand: string;
  meta_title: string | null;
  meta_description: string | null;
  top_notes: string[];
  heart_notes: string[];
  base_notes: string[];
  accords: string[];
  search_terms: string[];
  gender_lean: "very_masculine" | "masculine" | "unisex" | "feminine" | "very_feminine" | null;
  house_description: string | null;
  is_verified: boolean;
  authenticity_batch_code: string | null;
  authenticity_packaging_notes: string | null;
  authenticity_other_notes: string | null;
  images: string[] | null;
};

const PROFILE_COLUMNS =
  "id, slug, name, brand, meta_title, meta_description, top_notes, heart_notes, base_notes, accords, search_terms, gender_lean, house_description, is_verified, authenticity_batch_code, authenticity_packaging_notes, authenticity_other_notes, images";

// Pages are cached: a database error must throw (the last good copy stays up), not be saved as "not found".
// cache(): generateMetadata and the page both call this in one render, so it hits the database once.
export const fetchPerfumeBySlug = cache(async (slug: string): Promise<PerfumeProfile | null> => {
  const supabase = createPublicSupabase();
  const { data, error } = await supabase
    .from("perfumes")
    .select(PROFILE_COLUMNS)
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw new Error(`fetchPerfumeBySlug: ${error.message}`);
  return data as PerfumeProfile | null;
})

export type SimilarPerfume = Pick<PerfumeProfile, "id" | "slug" | "name" | "brand" | "accords" | "images">;

export async function fetchSimilarPerfumes(
  perfume: Pick<PerfumeProfile, "id" | "brand" | "accords">,
  limit = 6
): Promise<SimilarPerfume[]> {
  if (perfume.accords.length === 0) return [];

  const supabase = createPublicSupabase();
  const { data, error } = await supabase
    .from("perfumes")
    .select("id, slug, name, brand, accords, images")
    .overlaps("accords", perfume.accords)
    .neq("id", perfume.id)
    .limit(40);

  if (error) {
    console.error("[perfumes] fetchSimilarPerfumes failed:", error.message);
    return [];
  }

  const candidates = (data ?? []) as SimilarPerfume[];
  return candidates
    .map((c) => {
      const shared = c.accords.filter((a) => perfume.accords.includes(a)).length;
      const brandBonus = c.brand === perfume.brand ? 1 : 0;
      return { entry: c, score: shared * 2 + brandBonus };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.entry);
}

export type ReviewAggregate = {
  review_count: number;
  rating_avg: number | null;
  rating_histogram: Record<string, number>;
  polls: Record<string, Record<string, { yes: number; no: number }>>;
  voter_counts: Record<string, number>;
};

export const EMPTY_AGGREGATE: ReviewAggregate = {
  review_count: 0,
  rating_avg: null,
  rating_histogram: {},
  polls: {},
  voter_counts: {},
};

export async function fetchPerfumeReviewAggregate(perfumeId: string): Promise<ReviewAggregate> {
  const supabase = createPublicSupabase();
  const { data, error } = await supabase
    .rpc("get_perfume_review_aggregate", { p_perfume_id: perfumeId })
    .single();

  if (error) throw new Error(`fetchPerfumeReviewAggregate: ${error.message}`);
  const row = data as ReviewAggregate;
  return {
    ...row,
    review_count: Number(row.review_count),
    rating_avg: row.rating_avg == null ? null : Number(row.rating_avg),
  };
}

export type PublicReview = {
  id: string;
  rating: 1 | 2 | 3 | 4 | 5;
  review_text: string | null;
  images: string[];
  owns_bottle: boolean;
  knows_seller: boolean;
  display_name: string;
  created_at: string;
};

export async function fetchPerfumeReviews(perfumeId: string): Promise<PublicReview[]> {
  const supabase = createPublicSupabase();
  const { data, error } = await supabase.rpc("get_perfume_reviews", {
    p_perfume_id: perfumeId,
  });
  if (error) throw new Error(`fetchPerfumeReviews: ${error.message}`);
  return (data ?? []) as PublicReview[];
}

/** 0-5 "flames" of recent activity (see supabase/perfume-trending.sql). */
export async function fetchPerfumeTrend(perfumeId: string): Promise<number> {
  const { data, error } = await createPublicSupabase().rpc("get_perfume_trend", {
    p_perfume_id: perfumeId,
  });
  if (error) {
    console.error("[perfumes] fetchPerfumeTrend failed:", error.message);
    return 0;
  }
  return Number(data ?? 0);
}

export async function submitDemandRequest(
  perfumeId: string,
  requestType: "notify" | "decant"
): Promise<void> {
  const supabase = createPublicSupabase();
  const { data: userData } = await supabase.auth.getUser();
  const { error } = await supabase.from("demand_requests").insert({
    perfume_id: perfumeId,
    request_type: requestType,
    user_id: userData.user?.id ?? null,
  });
  if (error) throw new Error(error.message);
}
