export type TocItem = { id: string; text: string }

const TAKEAWAYS = /^(key takeaways|in short|tl;?dr|মূল কথা|সংক্ষেপে)/i

const INTERNAL_HREF = /\shref="(?:https:\/\/(?:www\.)?cloudperfumebd\.com(?=[/"?#])|\/(?!\/)|#)/

const decode = (s: string) =>
  s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")

/**
 * Gives every H2 an anchor id and returns them as a table of contents.
 * An H2 named "Key takeaways" (or Bangla equivalent) followed by a list becomes a highlighted box instead.
 */
export function enhanceArticleHtml(html: string): { html: string; toc: TocItem[] } {
  const toc: TocItem[] = []
  const used = new Set<string>()
  let out = html.replace(/<h2([^>]*)>([\s\S]*?)<\/h2>/g, (_m, attrs: string, inner: string) => {
    const text = decode(inner.replace(/<[^>]+>/g, '')).trim()
    if (TAKEAWAYS.test(text)) return `<h2 data-takeaways${attrs}>${inner}</h2>`
    const base = text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '') || 'section'
    let id = base
    for (let n = 2; used.has(id); n++) id = `${base}-${n}`
    used.add(id)
    toc.push({ id, text })
    return `<h2 id="${id}"${attrs}>${inner}</h2>`
  })
  out = out.replace(
    /<h2 data-takeaways[^>]*>([\s\S]*?)<\/h2>\s*(<(ul|ol)\b[^>]*>[\s\S]*?<\/\3>)/,
    '<aside class="takeaways"><p class="takeaways-title">$1</p>$2</aside>'
  )
  // Wide tables scroll sideways inside their own box instead of squeezing or stretching the page on phones.
  out = out.replace(/<table\b[\s\S]*?<\/table>/g, (t) => `<div class="table-scroll">${t}</div>`)
  // The editor stamps new-tab + nofollow on every link. Our own pages should open in place and be followed by Google.
  out = out.replace(/<a\b[^>]*>/g, (tag) =>
    INTERNAL_HREF.test(tag) ? tag.replace(/\s(?:target|rel)="[^"]*"/g, '') : tag
  )
  return { html: out, toc }
}

/** ~200 words a minute, plus ~12s per image (many posts carry text inside images). */
export function readMinutes(html: string): number {
  const words = html.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length
  const images = (html.match(/<img\b/g) ?? []).length
  return Math.max(1, Math.round(words / 200 + images * 0.2))
}
