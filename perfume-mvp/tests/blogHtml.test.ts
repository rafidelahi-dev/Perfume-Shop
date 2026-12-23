import { describe, expect, it } from 'vitest'
import { enhanceArticleHtml, readMinutes } from '@/lib/blogHtml'

describe('enhanceArticleHtml', () => {
  it('anchors h2s, dedupes ids, boxes key takeaways', () => {
    const { html, toc } = enhanceArticleHtml(
      '<h2>Key takeaways</h2><ul><li>a</li></ul><p>x</p><h2>Best &amp; Budget</h2><h2>Best &amp; Budget</h2><h2>শীতের পারফিউম</h2>'
    )
    expect(toc.map((t) => t.id)).toEqual(['best-budget', 'best-budget-2', 'শীতের-পারফিউম'])
    expect(toc[0].text).toBe('Best & Budget')
    expect(html).toContain('<aside class="takeaways"><p class="takeaways-title">Key takeaways</p><ul><li>a</li></ul></aside>')
    expect(html).toContain('<h2 id="best-budget">')
  })
  it('counts images toward reading time', () => {
    expect(readMinutes('<p>hi</p>' + '<img src="x">'.repeat(10))).toBe(2)
  })
})

it('opens our own links in place and keeps shop links in a new tab', () => {
  const a = (href: string) => `<a target="_blank" rel="noopener noreferrer nofollow" href="${href}">x</a>`
  const out = (href: string) => enhanceArticleHtml(a(href)).html
  for (const own of ['/fragrance/x', '#faq', 'https://www.cloudperfumebd.com/blog', 'https://cloudperfumebd.com'])
    expect(out(own)).toBe(`<a href="${own}">x</a>`)
  for (const other of ['https://decantworldbd.com/', '//evil.com', 'https://cloudperfumebd.com.evil.com/'])
    expect(out(other)).toBe(a(other))
})
