import { describe, expect, it } from 'vitest'
import { listingFilter, nameSearchFilters, slugsForListingNames } from '@/lib/listingMatch'

const perfumes = [
  { slug: 'khamrah', name: 'Khamrah', search_terms: ['khamrah'] },
  { slug: 'asad', name: 'Asad', search_terms: [] },
  { slug: 'blank', name: 'Blank', search_terms: [''] },
]

describe('slugsForListingNames', () => {
  it('matches search terms, falls back to the name, and ignores case', () => {
    expect(slugsForListingNames(perfumes, ['Lattafa KHAMRAH Qahwa', 'asad zanzibar'])).toEqual(['khamrah', 'asad'])
  })
  it('matches a bare name when the search term includes the brand', () => {
    const dior = [{ slug: 'dior-sauvage', name: 'Sauvage', search_terms: ['Dior Sauvage'] }]
    expect(slugsForListingNames(dior, ['sauvage '])).toEqual(['dior-sauvage'])
    expect(slugsForListingNames(dior, ['Sauvage Elixir'])).toEqual([])
  })
  it('never lets an empty term match everything', () => {
    expect(slugsForListingNames(perfumes, ['Something else'])).toEqual([])
  })
})

describe('listingFilter', () => {
  it('pairs the exact name with the brand and quotes special characters', () => {
    expect(listingFilter({ name: 'A "B", C', brand: 'Dior', search_terms: ['', 'Dior X'] })).toBe(
      'perfume_name.ilike."%Dior X%",' +
        'and(perfume_name.ilike."A \\"B\\", C",brand.ilike."Dior"),' +
        'and(perfume_name.ilike."A \\"B\\", C ",brand.ilike."Dior")'
    )
  })
})

it('searches each typed word on its own, and loosely by its first letters', () => {
  expect(nameSearchFilters('Rayhaan (Elixir),')).toEqual(['name.ilike.%Rayhaan%,brand.ilike.%Rayhaan%', 'name.ilike.%Elixir%,brand.ilike.%Elixir%'])
  expect(nameSearchFilters('Nocturne', true)).toEqual(['name.ilike.%Noctu%,brand.ilike.%Noctu%'])
  expect(nameSearchFilters('?!')).toEqual([])
})
