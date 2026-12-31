import { cache } from "react";
import type { FragranceListing } from "@/components/perfume/WhereToBuy";
import { createPublicSupabase } from "@/lib/queries/perfumes";
import { listingFilter } from "@/lib/listingMatch";
import { effectivePrice } from "@/lib/listingUtils";
import { buildMatchIndex, matchPerfume } from "@/lib/shopMatch";

type Wanted = { id: string; name: string; brand: string; search_terms: string[] };

/**
 * Listings on our site for one perfume, cheapest first. cache(): one lookup per render.
 * sureOnly: only listings that are certainly this perfume, for messages we send to people.
 */
export const fetchPerfumeListings = cache(async (perfume: Wanted, sureOnly = false): Promise<FragranceListing[]> => {
  const supabase = createPublicSupabase();
  const [{ data, error }, siblings] = await Promise.all([
    supabase
      .from('listings')
      .select('id, user_id, brand, perfume_name, price, min_price, type, images, bottle_size_ml, partial_left_ml, decant_options, profiles!inner(display_name, username)')
      .or(listingFilter(perfume))
      .eq('is_hidden', false)
      .eq('status', 'available')
      .order('price', { ascending: true })
      .limit(20),
    supabase.from('perfumes').select('id, name, brand, gender_lean').eq('brand', perfume.brand).limit(1000),
  ]);

  const failed = error ?? siblings.error;
  if (failed) throw new Error(`fetchPerfumeListings: ${failed.message}`);
  // The name search is loose ("Hawas" also finds "Hawas Viper"): drop a listing that is clearly another perfume.
  const index = buildMatchIndex(siblings.data ?? []);
  return ((data ?? []) as unknown as FragranceListing[])
    .filter((l) => {
      const m = matchPerfume(index, `${l.brand ?? ''} ${l.perfume_name ?? ''}`, l.brand ?? '');
      const id = m?.sure ? m.perfume.id : null;
      return !!l.profiles?.username && (sureOnly ? id === perfume.id : !id || id === perfume.id);
    })
    .sort((a, b) => effectivePrice(a) - effectivePrice(b));
});
