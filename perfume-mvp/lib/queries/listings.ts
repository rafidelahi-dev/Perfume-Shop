import { supabase } from "../supabaseClient";
import { getSessionUserId } from "./auth";
import { refreshPages } from "./refresh";

export async function fetchMyListings(){
    const userId = await getSessionUserId();
    const { data, error} = await supabase.from("listings").select("*").eq("user_id", userId).order("created_at", {ascending: false});
    if(error) throw error;
    return data ?? [];
}

export async function insertListing(values: Record<string, unknown>){
    const userId = await getSessionUserId();
    const {data, error} = await supabase.from("listings").insert({"user_id": userId, ...values}).select("id, perfume_name")
    if(error) throw error;
    refreshPages({ listings: data });
}

export async function fetchPublicListings(filters: { brand?: string; q?: string }) {
  let query = supabase
    .from("listings")
    .select(`*, profiles:profiles(display_name, username)`)
    .eq("is_hidden", false)
    .order("created_at", { ascending: false });

  if (filters.brand) query = query.ilike("brand", `%${filters.brand}%`);
  if (filters.q) query = query.or(`perfume_name.ilike.%${filters.q}%,brand.ilike.%${filters.q}%,sub_brand.ilike.%${filters.q}%`);

  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}


export async function deleteMyListing(id: string) {
  const userId = await getSessionUserId();
  const { data, error } = await supabase
    .from("listings")
    .delete()
    .eq("id", id)
    .eq("user_id", userId)
    .select("id, perfume_name");
  if (error) throw error;
  refreshPages({ listings: data });
}
