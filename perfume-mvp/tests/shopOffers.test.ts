import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/queries/perfumes', () => ({ createPublicSupabase: vi.fn() }))
const { groupByShop } = await import('@/lib/queries/shopOffers')

const o = (shop: string, size_ml: number | null, price: number, in_stock = true) =>
  ({ shop, size_ml, price, in_stock, url: `${shop}-${size_ml}`, title: '', checked_at: '', image_url: null })

describe('groupByShop', () => {
  it('lists each shop once, with stock first, then by lowest starting price', () => {
    const groups = groupByShop([o('a', 100, 3000), o('b', 5, 300), o('a', 5, 250), o('c', 5, 100, false), o('b', 100, 2800)])
    expect(groups.map((g) => g.shop)).toEqual(['a', 'b', 'c'])
    expect(groups[0].offers.map((x) => x.size_ml)).toEqual([5, 100])
  })
  it('shows the cheapest offer in stock on the card, not a cheaper sold-out one', () => {
    const [g] = groupByShop([o('a', 5, 100, false), o('a', 10, 480), o('a', 30, 400)])
    expect(g.from.price).toBe(400)
    expect(groupByShop([o('b', 5, 300, false), o('b', 10, 200, false)])[0].from.price).toBe(200)
  })
  it('marks the lowest price only where shops with stock can be compared', () => {
    const groups = groupByShop([o('a', 5, 250), o('b', 5, 300), o('c', 5, 100, false), o('a', 10, 480), o('a', null, 50), o('b', null, 60)])
    const marked = groups.flatMap((g) => g.offers.filter((x) => x.lowest).map((x) => `${g.shop}${x.size_ml}`))
    expect(marked).toEqual(['a5'])
  })
})
