import { supabase } from "../supabaseClient";
import { getSessionUserId } from "./auth";
import { refreshPages } from "./refresh";
import type { CostInfo, CostRecipe } from "../pricing";
import type { Draft } from "../bulkImport";

export type SellerSettings = {
  default_margin_pct: number; round_to: number; per_ml_rate: number | null;
  pricing_mode: "simple" | "detailed"; cost_recipe: CostRecipe | null;
};
export const DEFAULT_SETTINGS: SellerSettings = { default_margin_pct: 20, round_to: 10, per_ml_rate: null, pricing_mode: "simple", cost_recipe: null };

/** The recipe only counts when the seller chose Detailed mode. */
export const activeRecipe = (s: SellerSettings): CostRecipe | null => (s.pricing_mode === "detailed" ? s.cost_recipe : null);

export async function fetchSettings(): Promise<SellerSettings> {
  const userId = await getSessionUserId();
  const { data, error } = await supabase
    .from("seller_settings")
    .select("default_margin_pct, round_to, per_ml_rate, pricing_mode, cost_recipe")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  return data
    ? { default_margin_pct: Number(data.default_margin_pct), round_to: Number(data.round_to), per_ml_rate: data.per_ml_rate == null ? null : Number(data.per_ml_rate),
        pricing_mode: data.pricing_mode === "detailed" ? "detailed" : "simple", cost_recipe: (data.cost_recipe as CostRecipe | null) ?? null }
    : DEFAULT_SETTINGS;
}

export async function saveSettings(s: SellerSettings) {
  const userId = await getSessionUserId();
  const { error } = await supabase
    .from("seller_settings")
    .upsert({ user_id: userId, ...s, updated_at: new Date().toISOString() });
  if (error) throw error;
}

export async function fetchCosts(): Promise<Record<string, CostInfo>> {
  const userId = await getSessionUserId();
  const { data, error } = await supabase.from("listing_costs").select("listing_id, cost_total, cost_bottle_ml, line_overrides").eq("user_id", userId);
  if (error) throw error;
  return Object.fromEntries(
    (data ?? []).map((r) => [r.listing_id as string, { cost_total: Number(r.cost_total), cost_bottle_ml: r.cost_bottle_ml == null ? null : Number(r.cost_bottle_ml), line_overrides: r.line_overrides ?? null }])
  );
}

export async function saveCost(listingId: string, cost: CostInfo | null) {
  const userId = await getSessionUserId();
  if (!cost) {
    const { error } = await supabase.from("listing_costs").delete().eq("listing_id", listingId).eq("user_id", userId);
    if (error) throw error;
    return;
  }
  const { error } = await supabase
    .from("listing_costs")
    .upsert({ listing_id: listingId, user_id: userId, ...cost, updated_at: new Date().toISOString() });
  if (error) throw error;
}

/** Insert many listings; returns the new rows' ids in input order. Chunked so one bad row fails only its chunk. */
export async function bulkInsertListings(rows: Record<string, unknown>[]) {
  const userId = await getSessionUserId();
  const ok: string[] = [];
  const failed: { index: number; message: string }[] = [];
  const added: { id: string; perfume_name: string | null }[] = [];
  for (let i = 0; i < rows.length; i += 20) {
    const chunk = rows.slice(i, i + 20);
    const { data, error } = await supabase.from("listings").insert(chunk.map((r) => ({ user_id: userId, ...r }))).select("id, perfume_name");
    if (!error) { added.push(...(data ?? [])); ok.push(...(data ?? []).map((d) => d.id as string)); continue; }
    // retry one by one so a single bad row doesn't sink its neighbours
    for (let j = 0; j < chunk.length; j++) {
      const one = await supabase.from("listings").insert({ user_id: userId, ...chunk[j] }).select("id, perfume_name").single();
      if (one.error) failed.push({ index: i + j, message: one.error.message });
      else { added.push(one.data); ok.push(one.data.id as string); }
    }
  }
  if (added.length) refreshPages({ listings: added });
  return { ok, failed };
}

export async function updateListingPrice(id: string, price: number) {
  const userId = await getSessionUserId();
  const { data, error } = await supabase.from("listings").update({ price }).eq("id", id).eq("user_id", userId).select("id, perfume_name");
  if (error) throw error;
  refreshPages({ listings: data });
}

/** Rename my listing to a catalogue perfume, so its page, market price and alerts find it. */
export async function connectListing(id: string, perfume: { name: string; brand: string }, oldName: string | null) {
  const userId = await getSessionUserId();
  const { data, error } = await supabase.from("listings").update({ brand: perfume.brand, sub_brand: null, perfume_name: perfume.name })
    .eq("id", id).eq("user_id", userId).select("id, perfume_name");
  if (error) throw error;
  if (!data.length) throw new Error("Could not update this listing. Refresh the page and try again.");
  refreshPages({ listings: [...data, { id, perfume_name: oldName }] });
}

/** Apply a % change to many listings (intact/partial price; every decant size). */
export async function adjustPrices(
  rows: { id: string; type: string | null; price: number | null; decant_options: { ml: number; price: number }[] | null }[],
  pct: number,
  step: number
) {
  const userId = await getSessionUserId();
  const f = 1 + pct / 100;
  const r = (n: number) => Math.max(1, step > 1 ? Math.round((n * f) / step) * step : Math.round(n * f));
  const changed: { id: string; perfume_name: string | null }[] = [];
  try {
    for (const l of rows) {
      const patch =
        l.type === "decant"
          ? { decant_options: (l.decant_options ?? []).map((o) => ({ ml: o.ml, price: r(o.price) })) }
          : l.price != null ? { price: r(Number(l.price)) } : null;
      if (!patch) continue;
      const { data, error } = await supabase.from("listings").update(patch).eq("id", l.id).eq("user_id", userId).select("id, perfume_name");
      if (error) throw error;
      changed.push(...(data ?? []));
    }
  } finally {
    // rows before a failure did change
    if (changed.length) refreshPages({ listings: changed });
  }
}

export async function setManySold(ids: string[], sold: boolean) {
  const userId = await getSessionUserId();
  const { data, error } = await supabase
    .from("listings")
    .update({ status: sold ? "sold" : "available", sold_at: sold ? new Date().toISOString() : null })
    .in("id", ids)
    .eq("user_id", userId)
    .select("id, perfume_name");
  if (error) throw error;
  refreshPages({ listings: data });
}

export async function deleteMany(ids: string[]) {
  const userId = await getSessionUserId();
  const { data, error } = await supabase.from("listings").delete().in("id", ids).eq("user_id", userId).select("id, perfume_name");
  if (error) throw error;
  refreshPages({ listings: data });
}

export async function fetchListingById(id: string) {
  const userId = await getSessionUserId();
  const { data, error } = await supabase.from("listings").select("*").eq("id", id).eq("user_id", userId).maybeSingle();
  if (error) throw error;
  return data;
}

// ---- Drafts (import rows still missing photos or fields) -------------------

export async function fetchDrafts(): Promise<Draft[]> {
  const userId = await getSessionUserId();
  const { data, error } = await supabase.from("listing_drafts").select("id, data").eq("user_id", userId).order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []).map((r) => ({ ...(r.data as Draft), key: r.id as string, draftId: r.id as string }));
}

/** Insert new drafts, update ones that already have an id. */
export async function saveDrafts(drafts: Draft[]) {
  const userId = await getSessionUserId();
  const now = new Date().toISOString();
  const strip = ({ key: _k, draftId: _d, ...rest }: Draft) => rest; // eslint-disable-line @typescript-eslint/no-unused-vars
  const fresh = drafts.filter((d) => !d.draftId).map((d) => ({ user_id: userId, data: strip(d) }));
  if (fresh.length) {
    const { error } = await supabase.from("listing_drafts").insert(fresh);
    if (error) throw error;
  }
  for (const d of drafts.filter((x) => x.draftId)) {
    const { error } = await supabase.from("listing_drafts").update({ data: strip(d), updated_at: now }).eq("id", d.draftId!).eq("user_id", userId);
    if (error) throw error;
  }
}

export async function deleteDrafts(ids: string[]) {
  if (!ids.length) return;
  const userId = await getSessionUserId();
  const { error } = await supabase.from("listing_drafts").delete().in("id", ids).eq("user_id", userId);
  if (error) throw error;
}

export async function countDrafts(): Promise<number> {
  const userId = await getSessionUserId();
  const { count, error } = await supabase.from("listing_drafts").select("id", { count: "exact", head: true }).eq("user_id", userId);
  if (error) throw error;
  return count ?? 0;
}

// ---- Sales log (private) --------------------------------------------------
export type Sale = { id: string; listing_id: string | null; size_ml: number | null; qty: number; price: number; sold_at: string };

export async function fetchSales(): Promise<Sale[]> {
  const userId = await getSessionUserId();
  const { data, error } = await supabase
    .from("listing_sales").select("id, listing_id, size_ml, qty, price, sold_at").eq("user_id", userId).order("sold_at", { ascending: false }).limit(1000);
  if (error) throw error;
  return (data ?? []).map((s) => ({ ...s, size_ml: s.size_ml == null ? null : Number(s.size_ml), price: Number(s.price) })) as Sale[];
}

export async function logSales(rows: { listing_id: string; size_ml: number | null; qty: number; price: number }[]) {
  if (!rows.length) return;
  const userId = await getSessionUserId();
  const { error } = await supabase.from("listing_sales").insert(rows.map((r) => ({ user_id: userId, ...r })));
  if (error) throw error;
}

/** Relisting a bottle undoes its whole-bottle sale so profit isn't counted twice. */
export async function undoWholeSales(listingIds: string[]) {
  if (!listingIds.length) return;
  const userId = await getSessionUserId();
  const { error } = await supabase.from("listing_sales").delete().in("listing_id", listingIds).eq("user_id", userId).is("size_ml", null);
  if (error) throw error;
}

export async function deleteSale(id: string) {
  const userId = await getSessionUserId();
  const { error } = await supabase.from("listing_sales").delete().eq("id", id).eq("user_id", userId);
  if (error) throw error;
}
