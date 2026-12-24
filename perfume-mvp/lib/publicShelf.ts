import "server-only";
import { cache } from "react";
import { createAdminClient } from "./supabaseAdmin";
import { fetchAllRows } from "./fetchAllRows";
import { toShelfItem, type ShelfRow } from "./shelf";

/** A shelf its owner has made shareable, or null. Private columns (notes, purchase date) are never read. */
export const fetchPublicShelf = cache(async (username: string) => {
  const db = createAdminClient();
  const { data: owner, error } = await db.from("profiles")
    .select("id, username, display_name").eq("username", username).eq("shelf_public", true).maybeSingle();
  if (error) throw new Error(error.message);
  if (!owner) return null;
  const rows = await fetchAllRows<ShelfRow>((a, b) =>
    db.from("user_perfumes").select("id, brand, name, images, perfumes(slug, images, is_hidden)").eq("user_id", owner.id)
      .order("created_at", { ascending: false }).order("id").range(a, b) as unknown as PromiseLike<{ data: ShelfRow[] | null; error: { message: string } | null }>);
  return { username: owner.username as string, name: (owner.display_name as string | null)?.trim() || (owner.username as string), items: rows.map(toShelfItem) };
});
