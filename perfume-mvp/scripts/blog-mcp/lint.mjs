// Blog rules checked before a draft is saved. Pure (no network) so it can be unit-tested.
// Database-backed checks (do the perfumes and posts exist?) live in server.mjs.
// Rules come from the project memory: catalogue sync, BD availability, linking, source-credit ban.

const EXCLUDED_SHOPS = ['tashrifbd', 'shanjoyperfumes', 'thedecantcompany', 'dreamperfumesbd', 'perfumeshopbd', 'aromatica', 'scentbd.com']
const SOURCE_BAN = [
  [/fragrantica(?!\s*(bangladesh|bd))(?!bangladesh)/i, 'names Fragrantica (only the shop "Fragrantica Bangladesh" is allowed)'],
  [/parfumo|basenotes/i, 'names a source site (Parfumo/Basenotes)'],
  [/according to\b/i, '"according to ..." credits a source; state the fact plainly'],
  [/scentbd/i, 'mentions ScentBD (never suggest or discuss it)'],
  [/perfumecenter|perfumesyndicate/i, 'mentions a site we do not use'],
]

export const FRAGRANCE_HREF = /\]\(\s*(?:https:\/\/www\.cloudperfumebd\.com)?\/fragrance\/([a-z0-9-]+)\s*\)/g
export const BLOG_HREF = /\]\(\s*(?:https:\/\/www\.cloudperfumebd\.com)?\/blog\/([a-z0-9-]+)\s*\)/g

export const linkedSlugs = (body, re) => [...new Set([...body.matchAll(re)].map((m) => m[1]))]

/** @returns {{errors: string[], warnings: string[]}} */
export function lintStatic(meta, body) {
  const errors = []
  const warnings = []
  const err = (m) => errors.push(m)
  const warn = (m) => warnings.push(m)

  for (const k of ['title', 'slug', 'excerpt', 'meta_title', 'meta_description', 'author', 'cover_image_url']) {
    if (!meta[k]) err(`front matter is missing "${k}"`)
  }
  if (meta.slug && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(meta.slug)) err('slug must be lowercase-words-with-dashes')
  if (!Array.isArray(meta.fragrance_slugs) || meta.fragrance_slugs.length === 0) err('fragrance_slugs is empty: tag every perfume in the post')
  if (!Array.isArray(meta.categories) || meta.categories.length === 0) err('pick at least one category')
  const faq = (meta.faq ?? []).filter((f) => f?.q && f?.a)
  if (faq.length < 3) err(`FAQ needs at least 3 items (has ${faq.length}); aim for 5 to 9`)
  if (meta.meta_title && meta.meta_title.length > 62) warn(`meta_title is ${meta.meta_title.length} chars; keep it near 60`)
  const md = meta.meta_description?.length ?? 0
  if (meta.meta_description && (md < 110 || md > 165)) warn(`meta_description is ${md} chars; aim for 120 to 160`)
  if (meta.excerpt && meta.excerpt.length < 80) warn('excerpt is very short; write 1 to 3 sentences')

  if (/^#\s/m.test(body)) err('body has an H1 ("# "); the title is the H1, start at "## "')
  if (/\[(IMAGE|CHART|VIDEO|CALLOUT|INTERNAL-LINK)\b|<!--/.test(body)) err('a draft marker or HTML comment is still in the body')
  if (!/^##\s+(key takeaways|in short|tl;?dr)/im.test(body)) warn('no "## Key takeaways" section near the top')
  if (!/spot-fake-perfume-bangladesh/.test(body)) err('missing the fake-check link to /blog/spot-fake-perfume-bangladesh')
  if (!/\]\(\s*(?:https:\/\/www\.cloudperfumebd\.com)?\/fragrance\//.test(body)) err('no link to any /fragrance/<slug> page')
  if (!/\]\(\s*https?:\/\/(?!www\.cloudperfumebd\.com)/.test(body)) warn('no outside shop links; every perfume should link every BD shop that sells it')
  if (/৳/.test(body) && !/checked/i.test(body)) warn('prices shown but no "checked <date>" stamp')
  if ((body.match(/—/g) ?? []).length > 3) warn('more than 3 em dashes; reads machine-written, use commas or full stops')

  // The markdown converter drops links that sit inside **bold**.
  for (const [i, line] of body.split('\n').entries()) {
    for (const m of line.matchAll(/\*\*(.+?)\*\*/g)) {
      if (m[1].includes('](')) err(`line ${i + 1}: link inside **bold** gets dropped; move the link outside the bold`)
    }
  }
  const text = `${meta.title}\n${meta.excerpt}\n${body}\n${faq.map((f) => `${f.q} ${f.a}`).join('\n')}`
  for (const [re, why] of SOURCE_BAN) if (re.test(text)) err(why)
  for (const m of body.matchAll(/\]\((https?:\/\/[^)\s]+)\)/g)) {
    const bad = EXCLUDED_SHOPS.find((d) => m[1].toLowerCase().includes(d))
    if (bad) err(`links to an excluded shop (${bad}): ${m[1]}`)
  }
  return { errors, warnings }
}
