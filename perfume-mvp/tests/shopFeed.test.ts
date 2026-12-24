import { describe, expect, it } from 'vitest'
import { decode, readWoo, robotsAllow, variantSize } from '@/lib/shopFeed'

const woo = (o: object) => ({ id: 1, name: 'Rasasi Hawas', permalink: 'https://s.com/p/1', type: 'simple', is_in_stock: true, prices: { price: '45000', currency_minor_unit: 2 }, ...o })

describe('shop feeds', () => {
  it('reads sizes however shops write them', () => {
    expect(variantSize('Size: 30ml Decant (450+ Spray)')).toBe(30)
    expect(variantSize('ML: 100')).toBe(100)
    expect(variantSize('Colour: Red')).toBeNull()
  })
  it('uses each option of a product with its own price, never the parent price', () => {
    const rows = readWoo(
      [woo({ type: 'variable' }), woo({ id: 2, permalink: 'https://s.com/p/2', name: 'Hawas &#8211; Ice 100ml' })],
      [woo({ id: 9, parent: 1, variation: 'Size: 10 ml', permalink: 'https://s.com/p/1?size=10', is_in_stock: false }), woo({ id: 8, parent: 1, variation: 'Size: Tester', permalink: 'https://s.com/p/1?t' })]
    )
    expect(rows.map((r) => [r.product_key, r.title, r.size_ml, r.price, r.in_stock])).toEqual([
      ['2', 'Hawas – Ice 100ml', 100, 450, true],
      ['1', 'Rasasi Hawas', 10, 450, false],
    ])
  })
  it('drops free or odd rows', () => {
    expect(readWoo([woo({ prices: { price: '0', currency_minor_unit: 0 } }), woo({ permalink: 'javascript:x' })], [])).toEqual([])
  })
  it('obeys robots.txt', () => {
    expect(robotsAllow('User-agent: *\nDisallow: /wp-admin/\n', '/wp-json/wc')).toBe(true)
    expect(robotsAllow('User-agent: GPTBot\nDisallow: /\n\nUser-agent: *\nDisallow:\n', '/products.json')).toBe(true)
    expect(robotsAllow('User-agent: *\nDisallow: /wp-json/\n', '/wp-json/wc')).toBe(false)
    expect(robotsAllow('User-agent: *\nDisallow: /\nAllow: /products', '/products.json')).toBe(true)
  })
  it('decodes text', () => expect(decode('Dolce &amp; Gabbana')).toBe('Dolce & Gabbana'))
})
