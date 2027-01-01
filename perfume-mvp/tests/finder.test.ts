import { describe, expect, it } from 'vitest'
import { bestDeals, countUnlabelled, dropSlips, findPerfumes, fromQuery, NO_FILTERS, noteIs, noteWeights, saving, searchFor, seasonsOf, toQuery, type FinderPerfume } from '@/lib/finder'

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
  it('treats spellings of one note as the same', () => {
    for (const [note, wanted] of [['Agarwood (Oud)', 'oud'], ['Cambodian Oudh', 'oud'], ['oud', 'agarwood'], ['Virginian Cedarwood', 'cedar'], ['White Musks', 'musk'],
      ['Mandarin Orange', 'mandarin'], ['Jasmine Sambac Absolute', 'jasmine'], ['Coconut Milk', 'coconut'], ['Vanilla from Madagascar', 'vanilla']]) {
      expect(noteIs(note, wanted), `${note} / ${wanted}`).toBe(true)
    }
    expect(noteIs('Musk Rose', 'musk')).toBe(false)
  })
  it('search ignores accents, apostrophes, word order and knows nicknames', () => {
    for (const [full, q] of [['Lancôme Idôle', 'lancome idole'], ['Lancome Idole', 'lancôme'], ['Rasasi Hawas', 'hawas rasasi'], ['YSL L’Homme', "l'homme"], ['YSL L’Homme', 'lhomme'],
      ['Chanel N°5', 'chanel no 5'], ['Chanel N°5', 'n5'], ['Dolce & Gabbana The One', 'dolce&gabbana'], ['Dolce & Gabbana The One', 'd&g the one'],
      ['Armaf Club de Nuit Intense Man', 'cdnim'], ['Jean Paul Gaultier Le Male', 'jpg le male'], ['Afnan 9pm', '9 PM']]) {
      expect(searchFor(q)(full), `${q} in ${full}`).toBe(true)
    }
    expect(searchFor('cdnim')('Armaf Club de Nuit Intense Woman')).toBe(false)
    expect(searchFor('no 5')('Roja 500 Years')).toBe(false)
    expect(searchFor('dior sauvage')('Dior Homme')).toBe(false)
    expect(searchFor('ডিওর')('Dior Homme')).toBe(false)
  })
  it('finds nothing for a shared link to a perfume that is gone', () => {
    expect(find({ like: 'gone' })).toEqual([])
  })
  it('counts perfumes left out only because nobody labelled them', () => {
    const list = [...all, p('unlabelled', { gender: null, top: ['Lemon'] })]
    expect(countUnlabelled(list, { ...NO_FILTERS, gender: 'men' }, noteWeights(list))).toBe(1)
    expect(countUnlabelled(list, { ...NO_FILTERS, gender: 'men', notes: ['saffron'] }, noteWeights(list))).toBe(0)
    expect(countUnlabelled(list, NO_FILTERS, noteWeights(list))).toBe(0)
  })
  it('drops a shop price with a digit missing, keeps real bargains', () => {
    const o = (price: number, size_ml: number | null = 90) => ({ price, size_ml })
    expect(dropSlips([o(280), o(2800), o(300, 5), o(570, 10)])).toEqual([o(2800), o(300, 5), o(570, 10)]) // Ajmal Blu, Jan 2027
    expect(dropSlips([o(900), o(2800), o(300, 5), o(570, 10)])).toHaveLength(4)
    expect(dropSlips([o(280), o(2800)])).toHaveLength(2) // two prices cannot say which one is wrong
    expect(dropSlips([o(5, null), o(300, 5)])).toHaveLength(2)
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
