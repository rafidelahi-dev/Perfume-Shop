import { supabase } from "@/lib/supabaseClient";

export type PerfumeSuggestion = {
  brand: string;
  perfume_name: string;
  sub_brand: string | null;
};

// Catalog (`perfumes`, ~300+ rows) + names already used by sellers (`perfume_score`), de-duplicated.
export async function fetchPerfumeSuggestions(): Promise<PerfumeSuggestion[]> {
  const [score, catalog] = await Promise.all([
    supabase.from("perfume_score").select("brand, perfume_name, sub_brand"),
    supabase.from("perfumes").select("brand, name").limit(2000),
  ]);
  if (score.error) throw score.error;
  const out = new Map<string, PerfumeSuggestion>();
  for (const r of (score.data ?? []) as PerfumeSuggestion[]) {
    out.set(`${r.brand}|${r.perfume_name}`.toLowerCase(), r);
  }
  for (const r of (catalog.data ?? []) as { brand: string | null; name: string | null }[]) {
    if (!r.brand || !r.name) continue;
    const k = `${r.brand}|${r.name}`.toLowerCase();
    if (!out.has(k)) out.set(k, { brand: r.brand, perfume_name: r.name, sub_brand: null });
  }
  return [...out.values()];
}
