import { describe, expect, it, vi } from 'vitest'
import { decode, fetchShopFeed, readShopify, readWoo, robotsAllow, variantSize } from '@/lib/shopFeed'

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
  it("takes the option's own picture, then the product's, and only https", () => {
    const pic = (src: string, thumbnail?: string) => ({ images: [{ src, thumbnail }] })
    const parent = woo({ type: 'variable', ...pic('https://s.com/big.jpg', 'https://s.com/small.jpg') })
    const option = (id: number, o: object = {}) => woo({ id, parent: 1, variation: `Size: ${id} ml`, permalink: `https://s.com/p/1?${id}`, ...o })
    expect(readWoo([parent], [option(5), option(10, pic('https://s.com/ten.jpg'))]).map((r) => r.image_url)).toEqual(['https://s.com/small.jpg', 'https://s.com/ten.jpg'])
    expect(readWoo([woo(pic('http://s.com/a.jpg')), woo({ permalink: 'https://s.com/p/3' })], []).map((r) => r.image_url)).toEqual([null, null])
    const shopify = readShopify('s.com', [{ id: 1, title: 'Hawas', handle: 'hawas', vendor: 'Rasasi', images: [{ src: 'https://cdn.shopify.com/a.heic?v=1' }], variants: [{ id: 1, title: '10ml', price: '450', available: true }] }])
    expect(shopify[0].image_url).toBe('https://cdn.shopify.com/a.heic?v=1&width=400')
  })
  it('obeys robots.txt', () => {
    expect(robotsAllow('User-agent: *\nDisallow: /wp-admin/\n', '/wp-json/wc')).toBe(true)
    expect(robotsAllow('User-agent: GPTBot\nDisallow: /\n\nUser-agent: *\nDisallow:\n', '/products.json')).toBe(true)
    expect(robotsAllow('User-agent: *\nDisallow: /wp-json/\n', '/wp-json/wc')).toBe(false)
    expect(robotsAllow('User-agent: *\nDisallow: /\nAllow: /products', '/products.json')).toBe(true)
  })
  it('decodes text', () => expect(decode('Dolce &amp; Gabbana')).toBe('Dolce & Gabbana'))
})

describe('fetchShopFeed', () => {
  it('also reads sold-out products a shop leaves out of its normal list', async () => {
    const product = (id: number, is_in_stock: boolean) => ({ id, name: `Hawas ${id} 100ml`, permalink: `https://s.test/${id}`, type: 'simple', is_in_stock, prices: { price: '100000', currency_minor_unit: 2 } })
    vi.stubGlobal('fetch', vi.fn(async (url: string) => new Response(
      url.endsWith('robots.txt') ? '' : JSON.stringify(url.includes('type=variation') ? [] : url.includes('outofstock') ? [product(2, false)] : [product(1, true)]))))
    const items = await fetchShopFeed('s.test', 'woo')
    vi.unstubAllGlobals()
    expect(items.map((i) => [i.url, i.in_stock])).toEqual([['https://s.test/1', true], ['https://s.test/2', false]])
  })
})
