export type ShelfRow = {
  id: string; brand: string; name: string; images: string[] | null;
  perfumes: { slug: string; images: string[] | null; is_hidden?: boolean } | null;
};
export type ShelfItem = {
  id: string; brand: string; name: string; image: string | null;
  /** The owner's own photo, not our white-background bottle picture. */
  ownPhoto: boolean;
  slug: string | null;
};

const STORAGE = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/`;

/** People can write any address into their own row, so only pictures in our storage are ever shown. */
export function toShelfItem(r: ShelfRow): ShelfItem {
  const own = r.images?.find((u) => u.startsWith(STORAGE)) ?? null;
  const p = r.perfumes?.is_hidden ? null : r.perfumes;
  return { id: r.id, brand: r.brand, name: r.name, image: own ?? p?.images?.[0] ?? null, ownPhoto: !!own, slug: p?.slug ?? null };
}
