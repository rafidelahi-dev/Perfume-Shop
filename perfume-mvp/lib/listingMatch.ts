const quote = (v: string) => `"${v.replace(/[\\"]/g, '\\$&')}"`

/** Supabase `or` filter for a fragrance's listings: a search term in the name, or the exact name with the same brand. */
export function listingFilter(p: { name: string; brand: string; search_terms: string[] }): string {
  const terms = p.search_terms.length > 0 ? p.search_terms : [p.name]
  // Sellers often type just "Sauvage" with the brand in its own field, sometimes with a trailing space.
  const exact = [p.name, `${p.name} `].map((n) => `and(perfume_name.ilike.${quote(n)},brand.ilike.${quote(p.brand)})`)
  return [...terms.filter((t) => t.trim()).map((t) => `perfume_name.ilike.${quote(`%${t}%`)}`), ...exact].join(',')
}

/** One Supabase `or` filter per typed word: each word must be in the name or the brand. `loose` compares only the first 5 letters. */
export function nameSearchFilters(typed: string, loose = false): string[] {
  return (typed.match(/[\p{L}\p{N}\p{M}]+/gu) ?? []).slice(0, 8)
    .map((w) => (loose ? w.slice(0, 5) : w))
    .map((w) => `name.ilike.%${w}%,brand.ilike.%${w}%`)
}

/** Fragrance pages to refresh for a listing: listingFilter's rule without the brand, so it may refresh one extra. */
export function slugsForListingNames(
  perfumes: { slug: string; name: string; search_terms: string[] | null }[],
  listingNames: string[]
): string[] {
  const names = listingNames.map((n) => n.toLowerCase())
  return perfumes
    .filter((p) => {
      const terms = p.search_terms?.length ? p.search_terms : [p.name]
      return terms.some((t) => t.trim() && names.some((n) => n.includes(t.toLowerCase()))) ||
        names.some((n) => n.trim() === p.name.toLowerCase())
    })
    .map((p) => p.slug)
}
