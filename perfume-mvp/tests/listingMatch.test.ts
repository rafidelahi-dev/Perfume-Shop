import { describe, expect, it } from 'vitest'
import { slugsForListingNames } from '@/lib/listingMatch'

const perfumes = [
  { slug: 'khamrah', name: 'Khamrah', search_terms: ['khamrah'] },
  { slug: 'asad', name: 'Asad', search_terms: [] },
  { slug: 'blank', name: 'Blank', search_terms: [''] },
]

describe('slugsForListingNames', () => {
  it('matches search terms, falls back to the name, and ignores case', () => {
    expect(slugsForListingNames(perfumes, ['Lattafa KHAMRAH Qahwa', 'asad zanzibar'])).toEqual(['khamrah', 'asad'])
  })
  it('never lets an empty term match everything', () => {
    expect(slugsForListingNames(perfumes, ['Something else'])).toEqual([])
  })
})
