import { describe, expect, it } from 'vitest'
import { bestDeals, findPerfumes, fromQuery, NO_FILTERS, noteIs, noteWeights, saving, seasonsOf, toQuery, type FinderPerfume } from '@/lib/finder'

const p = (slug: string, o: Partial<FinderPerfume> = {}): FinderPerfume => ({
  slug, name: slug, brand: 'B', image: null, gender: 'unisex', top: [], heart: [], base: [], accords: [], small: null, bottle: null, inStock: false, onSite: false, ...o,
})
const all = [
  p('dear', { top: ['Bergamot'], base: ['Madagascar Vanilla', 'Saffron'], accords: ['sweet', 'amber'], bottle: [10000, 100], inStock: true }),
  p('cheap', { top: ['Bergamot'], base: ['Vanilla', 'Saffron'], accords: ['sweet', 'amber'], bottle: [3000, 100], inStock: true }),
  p('fresh', { top: ['Lemon', 'Orange Blossom'], accords: ['citrus', 'aquatic'], small: [200, 5], gender: 'masculine', inStock: true }),
]
const find = (o: object) => findPerfumes(all, { ...NO_FILTERS, ...o }, noteWeights(all)).map((r) => r.p.slug)

describe('finder', () => {
  it('knows kinds of one note from different notes', () => {
    expect(noteIs('Turkish Rose', 'rose')).toBe(true)
    expect(noteIs('Vanilla Bean', 'vanilla')).toBe(true)
    expect(noteIs('Rosewood', 'rose')).toBe(false)
    expect(noteIs('Orange Blossom', 'orange')).toBe(false)
  })
  it('puts perfumes with every wanted note first and drops unwanted notes', () => {
    expect(find({ notes: ['vanilla', 'lemon'] })).toHaveLength(3)
    expect(find({ notes: ['vanilla'], no: ['saffron'] })).toEqual([])
    expect(find({ notes: ['vanilla'] })).toEqual(['cheap', 'dear'])
  })
  it('budget looks at the chosen size only', () => {
    expect(find({ max: 3000 })).toEqual(['cheap', 'fresh'])
    expect(find({ max: 3000, size: 'bottle' })).toEqual(['cheap'])
  })
  it('finds a cheaper lookalike', () => {
    expect(find({ like: 'dear', cheaper: true })).toEqual(['cheap'])
    expect(find({ like: 'cheap', cheaper: true })).toEqual([])
    expect(saving(all[0], all[1])).toBeCloseTo(0.7)
    expect(saving(p('a', { small: [100, 3] }), p('b', { small: [600, 30] }))).toBeNull()
  })
  it('season and gender', () => {
    expect(seasonsOf(['Citrus', 'aquatic', 'amber'])).toEqual(['summer'])
    expect(find({ season: 'winter' })).toEqual(['cheap', 'dear'])
    expect(find({ gender: 'women' })).toEqual(['cheap', 'dear'])
  })
  it('only counts what can be bought now', () => {
    expect(bestDeals([{ size_ml: 100, price: 5, in_stock: false }, { size_ml: 100, price: 900, in_stock: true }, { size_ml: null, price: 1, in_stock: true }]))
      .toEqual({ small: null, bottle: [900, 100], inStock: true })
  })
  it('survives the address bar', () => {
    const f = { ...NO_FILTERS, notes: ['oud', 'rose'], max: 500, stock: true, like: 'dear', cheaper: true }
    expect(fromQuery(toQuery(f))).toEqual(f)
    expect(fromQuery('max=-4&season=<x>&size=huge')).toEqual(NO_FILTERS)
  })
})
