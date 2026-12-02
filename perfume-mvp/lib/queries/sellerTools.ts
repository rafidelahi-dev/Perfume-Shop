import { supabase } from "../supabaseClient";
import { getSessionUserId } from "./auth";
import type { CostInfo } from "../pricing";

export type SellerSettings = { default_margin_pct: number; round_to: number; per_ml_rate: number | null };
export const DEFAULT_SETTINGS: SellerSettings = { default_margin_pct: 20, round_to: 10, per_ml_rate: null };

export async function fetchSettings(): Promise<SellerSettings> {
  const userId = await getSessionUserId();
  const { data, error } = await supabase
    .from("seller_settings")
    .select("default_margin_pct, round_to, per_ml_rate")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  return data
    ? { default_margin_pct: Number(data.default_margin_pct), round_to: Number(data.round_to), per_ml_rate: data.per_ml_rate == null ? null : Number(data.per_ml_rate) }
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
  const { data, error } = await supabase.from("listing_costs").select("listing_id, cost_total, cost_bottle_ml").eq("user_id", userId);
  if (error) throw error;
  return Object.fromEntries(
    (data ?? []).map((r) => [r.listing_id as string, { cost_total: Number(r.cost_total), cost_bottle_ml: r.cost_bottle_ml == null ? null : Number(r.cost_bottle_ml) }])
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
  for (let i = 0; i < rows.length; i += 20) {
    const chunk = rows.slice(i, i + 20);
    const { data, error } = await supabase.from("listings").insert(chunk.map((r) => ({ user_id: userId, ...r }))).select("id");
    if (!error) { ok.push(...(data ?? []).map((d) => d.id as string)); continue; }
    // retry one by one so a single bad row doesn't sink its neighbours
    for (let j = 0; j < chunk.length; j++) {
      const one = await supabase.from("listings").insert({ user_id: userId, ...chunk[j] }).select("id").single();
      if (one.error) failed.push({ index: i + j, message: one.error.message });
      else ok.push(one.data.id as string);
    }
  }
  return { ok, failed };
}

export async function updateListingPrice(id: string, price: number) {
  const userId = await getSessionUserId();
  const { error } = await supabase.from("listings").update({ price }).eq("id", id).eq("user_id", userId);
  if (error) throw error;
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
  for (const l of rows) {
    const patch =
      l.type === "decant"
        ? { decant_options: (l.decant_options ?? []).map((o) => ({ ml: o.ml, price: r(o.price) })) }
        : l.price != null ? { price: r(Number(l.price)) } : null;
    if (!patch) continue;
    const { error } = await supabase.from("listings").update(patch).eq("id", l.id).eq("user_id", userId);
    if (error) throw error;
  }
}

export async function setManySold(ids: string[], sold: boolean) {
  const userId = await getSessionUserId();
  const { error } = await supabase
    .from("listings")
    .update({ status: sold ? "sold" : "available", sold_at: sold ? new Date().toISOString() : null })
    .in("id", ids)
    .eq("user_id", userId);
  if (error) throw error;
}

export async function deleteMany(ids: string[]) {
  const userId = await getSessionUserId();
  const { error } = await supabase.from("listings").delete().in("id", ids).eq("user_id", userId);
  if (error) throw error;
}

export async function fetchListingById(id: string) {
  const userId = await getSessionUserId();
  const { data, error } = await supabase.from("listings").select("*").eq("id", id).eq("user_id", userId).maybeSingle();
  if (error) throw error;
  return data;
}
