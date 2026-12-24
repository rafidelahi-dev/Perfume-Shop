import { describe, expect, it } from 'vitest'
import { listingOffers, marketBySize, pricePosition } from '@/lib/market'
import { normalizeBdPhone } from '@/lib/sms'

const o = (from: string, size_ml: number | null, price: number, in_stock = true) => ({ from, size_ml, price, in_stock, url: null })

describe('market prices', () => {
  it('compares the same size only, each seller once, in stock only', () => {
    const [ten, hundred] = marketBySize([o('A', 10, 500), o('A', 10, 400), o('B', 10, 600), o('C', 10, 100, false), o('D', null, 5), o('A', 100, 3000)])
    expect(ten).toMatchObject({ size_ml: 10, low: 400, middle: 500, high: 600, sellers: 2 })
    expect(hundred).toMatchObject({ size_ml: 100, sellers: 1, middle: 3000 })
  })
  it('says below, same or above', () => {
    expect(pricePosition(800, 1000)).toEqual({ side: 'below', pct: 20 })
    expect(pricePosition(1040, 1000).side).toBe('same')
    expect(pricePosition(1300, 1000)).toEqual({ side: 'above', pct: 30 })
  })
  it('reads every decant size of a listing', () => {
    const l = { brand: 'A', perfume_name: 'B', type: 'decant', price: null, min_price: null, bottle_size_ml: 100, partial_left_ml: null, decant_options: [{ ml: 5, price: 250 }, { ml: 10, price: 450 }] }
    expect(listingOffers(l).map((x) => [x.size_ml, x.price])).toEqual([[5, 250], [10, 450]])
  })
})

describe('normalizeBdPhone', () => {
  it('accepts the usual ways of typing a number and refuses the rest', () => {
    for (const n of ['01712345678', '+8801712345678', '8801712-345678', '017 1234 5678']) expect(normalizeBdPhone(n)).toBe('+8801712345678')
    for (const n of ['', null, '0171234567', '01212345678', '+14155550123']) expect(normalizeBdPhone(n)).toBeNull()
  })
})
