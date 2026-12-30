export const MAX_COMPARE = 4

/** The perfume slugs a compare link carries (`p=a,b,c`): tidy, no repeats, at most four. */
export function compareSlugs(p: unknown): string[] {
  if (typeof p !== 'string') return []
  return [...new Set(p.split(',').filter((s) => /^[a-z0-9-]+$/.test(s)))].slice(0, MAX_COMPARE)
}
