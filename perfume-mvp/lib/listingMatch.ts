/** Fragrance pages that show a listing: same rule as fetchListings in app/fragrance/[slug]/page.tsx. */
export function slugsForListingNames(
  perfumes: { slug: string; name: string; search_terms: string[] | null }[],
  listingNames: string[]
): string[] {
  const names = listingNames.map((n) => n.toLowerCase())
  return perfumes
    .filter((p) => {
      const terms = p.search_terms?.length ? p.search_terms : [p.name]
      return terms.some((t) => t.trim() && names.some((n) => n.includes(t.toLowerCase())))
    })
    .map((p) => p.slug)
}
