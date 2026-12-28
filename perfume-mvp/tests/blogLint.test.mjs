import { describe, expect, it } from 'vitest'
import { lintStatic, linkedSlugs, FRAGRANCE_HREF } from '../scripts/blog-mcp/lint.mjs'

const meta = {
  title: 'A vs B', slug: 'a-vs-b', excerpt: 'A long enough excerpt that explains the post in a couple of clear sentences for readers.',
  meta_title: 'A vs B (Bangladesh Guide)', meta_description: 'A vs B: notes, who each suits, and where to buy in Bangladesh as a full bottle or decant, with prices in taka.',
  author: 'rafidelahi', cover_image_url: './img/a-vs-b/cover.png', categories: ['buying-guides'], fragrance_slugs: ['a', 'b'],
  faq: [{ q: '1', a: 'x' }, { q: '2', a: 'y' }, { q: '3', a: 'z' }],
}
const body = '## Key takeaways\n\n- one\n\nSee [A](/fragrance/a) and [B](/fragrance/b). Prices checked 28 December. ৳100.\n\n[Shop](https://shop.example/a)\n\n[fake check](/blog/spot-fake-perfume-bangladesh)\n'

describe('blog lint', () => {
  it('passes a clean post', () => {
    expect(lintStatic(meta, body).errors).toEqual([])
  })
  it('blocks links inside bold, source names, scentbd and an H1', () => {
    const bad = `${body}\n**[A](/fragrance/a)**\nAccording to Fragrantica.com it lasts. Try scentbd.com\n# Title\n`
    const { errors } = lintStatic(meta, bad)
    expect(errors.join('|')).toMatch(/bold/)
    expect(errors.join('|')).toMatch(/Fragrantica/)
    expect(errors.join('|')).toMatch(/ScentBD/)
    expect(errors.join('|')).toMatch(/H1/)
  })
  it('allows the shop named Fragrantica Bangladesh', () => {
    const { errors } = lintStatic(meta, `${body}\n[Fragrantica Bangladesh](https://fragranticabangladesh.com/x)\n`)
    expect(errors).toEqual([])
  })
  it('requires the fake-check link, FAQ and tagged perfumes', () => {
    const { errors } = lintStatic({ ...meta, faq: [], fragrance_slugs: [] }, body.replace('spot-fake-perfume-bangladesh', 'x'))
    expect(errors.length).toBeGreaterThanOrEqual(3)
  })
  it('lists linked fragrance slugs once', () => {
    expect(linkedSlugs('[x](/fragrance/a) [y](/fragrance/a) [z](https://www.cloudperfumebd.com/fragrance/b)', FRAGRANCE_HREF)).toEqual(['a', 'b'])
  })
})
