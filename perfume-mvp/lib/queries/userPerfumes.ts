import { supabase } from "../supabaseClient";
import { getSessionUserId } from "./auth";

export async function fetchMyPerfumes() {
    const userId = await getSessionUserId();
    const { data, error} = await supabase.from("user_perfumes").select("*, perfumes(slug, images)").eq("user_id", userId).order("created_at", {ascending: false})
    if(error) throw error;
    return data ?? [];
}

/** Same brand and name, ignoring case and extra spaces. */
export function sameBottle(brandA: string, nameA: string, brandB: string, nameB: string) {
    const n = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();
    return n(brandA) === n(brandB) && n(nameA) === n(nameB);
}

/** Puts a perfume from our catalogue on the shelf. Its picture and page come from the catalogue. */
export async function addToMyShelf(slug: string) {
    const userId = await getSessionUserId();
    const { data: p, error: missing } = await supabase.from("perfumes").select("id, brand, name").eq("slug", slug).single();
    if (missing) throw missing;
    // A hand-typed shelf entry with the same brand and name is the same bottle: link it instead of adding a copy.
    const { data: typed } = await supabase.from("user_perfumes").select("id, brand, name").eq("user_id", userId).is("perfume_id", null);
    const same = (typed ?? []).find((r) => sameBottle(r.brand, r.name, p.brand, p.name));
    if (same) {
        const { error: linkError } = await supabase.from("user_perfumes").update({ perfume_id: p.id }).eq("id", same.id).eq("user_id", userId);
        if (linkError && linkError.code !== "23505") throw linkError;
        return;
    }
    const { error } = await supabase.from("user_perfumes").insert({ user_id: userId, perfume_id: p.id, brand: p.brand, name: p.name, images: [] });
    if (error && error.code !== "23505") throw error; // 23505 = already on the shelf
}

export async function fetchShelfSharing() {
    const userId = await getSessionUserId();
    const { data, error } = await supabase.from("profiles").select("username, display_name, shelf_public").eq("id", userId).single();
    if (error) throw error;
    return data as { username: string; display_name: string | null; shelf_public: boolean };
}

export async function setShelfSharing(on: boolean) {
    const userId = await getSessionUserId();
    const { error } = await supabase.from("profiles").update({ shelf_public: on }).eq("id", userId);
    if (error) throw error;
}

export async function insertMyPerfumes(input: {brand: string; sub_brand?: string; name: string; images: string[]}){
    const userId = await getSessionUserId();
    const {error} = await supabase.from("user_perfumes").insert({
        user_id: userId,
        brand: input.brand,
        sub_brand: input.sub_brand || null,
        name: input.name,
        images: input.images,  
    })
    if(error) throw error;
}

export async function deleteMyPerfume(input: {id: string}){
    const userId = await getSessionUserId();
    const {error} = await supabase.from("user_perfumes").delete().eq("id", input.id).eq("user_id", userId);
    if(error) throw error;
}

export async function updateMyPerfume(input: {
  id: string;
  brand: string;
  sub_brand?: string | null;
  name: string;
  images: string[];
}) {
  const userId = await getSessionUserId();
  const { error } = await supabase
    .from("user_perfumes")
    .update({
      brand: input.brand,
      sub_brand: input.sub_brand ?? null,
      name: input.name,
      images: input.images,
    })
    .eq("id", input.id)
    .eq("user_id", userId); // RLS: ensure the row belongs to the user
  if (error) throw error;
}