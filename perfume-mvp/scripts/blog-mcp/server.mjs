#!/usr/bin/env node
// Cloud PerfumeBD blog tools for Claude chat / Claude Desktop (local MCP server over stdio).
// Claude Desktop starts this process itself, so no Claude Code session or terminal is needed.
// Setup: docs/BLOG-FROM-CLAUDE-CHAT.md. Rules the model must follow: scripts/blog-mcp/playbook.md.
// NEVER write to stdout here: stdout is the protocol channel. Log with console.error.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { dirname, resolve } from 'node:path'
import { createClient } from '@supabase/supabase-js'
import sharp from 'sharp'
import { z } from 'zod'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { splitDraft } from '../../lib/mdToTiptap.mjs'
import { SHOPS, OFFER_MAX_AGE_DAYS } from '../../lib/shops.ts'
import { lintStatic, linkedSlugs, FRAGRANCE_HREF, BLOG_HREF } from './lint.mjs'

const APP = resolve(import.meta.dirname, '../..')
const DRAFTS = resolve(APP, '../content/blog-drafts')
const SITE = 'https://www.cloudperfumebd.com'
const run = promisify(execFile)

const env = Object.fromEntries(
  readFileSync(resolve(APP, '.env.local'), 'utf8').split('\n')
    .map((l) => l.match(/^([A-Z0-9_]+)=(.*)$/)).filter(Boolean).map((m) => [m[1], m[2].trim().replace(/^["']|["']$/g, '')])
)
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

const text = (t) => ({ content: [{ type: 'text', text: typeof t === 'string' ? t : JSON.stringify(t, null, 2) }] })
const fail = (t) => ({ isError: true, content: [{ type: 'text', text: t }] })
const safe = (fn) => async (args) => { try { return await fn(args) } catch (e) { return fail(`${e?.message ?? e}`) } }
const today = () => new Date().toISOString().slice(0, 10)
const slugify = (s) => s.toLowerCase().replace(/['’`]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

const server = new McpServer({ name: 'cloudperfume-blog', version: '1.0.0' })
const playbook = () => readFileSync(resolve(import.meta.dirname, 'playbook.md'), 'utf8')

server.registerTool('blog_playbook', {
  description: 'READ THIS FIRST before writing any Cloud PerfumeBD blog post. Returns the full rules: research order, honesty rules, structure, SEO fields, images, save and publish steps. Also returns today\'s date.',
  inputSchema: {},
}, safe(async () => text(`Today is ${today()}.\n\n${playbook()}`)))

server.registerPrompt('write_blog', {
  title: 'Write a blog post',
  description: 'Start a Cloud PerfumeBD blog post on a topic, following the full playbook',
  argsSchema: { topic: z.string().describe('What the post is about, e.g. "Rave Now vs Qaed Al Fursan"') },
}, ({ topic }) => ({
  messages: [{ role: 'user', content: { type: 'text', text: `Today is ${today()}. Write a Cloud PerfumeBD blog post about: ${topic}\n\nFollow this playbook exactly and use the cloudperfume-blog tools for data, images, linting, saving and publishing.\n\n${playbook()}` } }],
}))

server.registerTool('list_posts', {
  description: 'List existing blog posts (slug, title, status). Use it to avoid duplicates and to pick internal links.',
  inputSchema: { limit: z.number().int().min(1).max(200).optional() },
}, safe(async ({ limit = 80 }) => {
  const { data, error } = await sb.from('blog_posts').select('slug, title, status, published_at').order('created_at', { ascending: false }).limit(limit)
  if (error) throw error
  return text(data)
}))

server.registerTool('find_perfumes', {
  description: 'Search the catalogue. Returns exact slug, brand, name, notes, accords, whether a picture exists and whether the row is hidden. Every perfume in a post must exist here.',
  inputSchema: { query: z.string().describe('Words from brand and/or name, e.g. "lattafa rave"'), limit: z.number().int().min(1).max(25).optional() },
}, safe(async ({ query, limit = 10 }) => {
  let q = sb.from('perfumes').select('slug, brand, name, top_notes, heart_notes, base_notes, accords, gender_lean, images, is_hidden, is_verified')
  for (const t of query.toLowerCase().split(/\s+/).filter(Boolean)) {
    const k = t.replace(/[^a-z0-9]/g, '')
    if (k) q = q.or(`slug.ilike.%${k}%,name.ilike.%${k}%,brand.ilike.%${k}%`)
  }
  const { data, error } = await q.limit(limit)
  if (error) throw error
  return text((data ?? []).map(({ images, ...p }) => ({ ...p, has_picture: (images ?? []).length > 0 })))
}))

server.registerTool('add_perfume', {
  description: 'Add a missing perfume to the catalogue (unverified, hidden=false, no picture). Only after confirming the notes from the brand site or BD shop pages. Fails if the slug already exists.',
  inputSchema: {
    brand: z.string(), name: z.string().describe('Name without the brand'),
    top_notes: z.array(z.string()).min(1), heart_notes: z.array(z.string()), base_notes: z.array(z.string()),
    accords: z.array(z.string()).min(1).describe('Main accords, lowercase'),
    gender_lean: z.string().optional().describe('masculine, feminine or unisex'),
  },
}, safe(async (a) => {
  const slug = slugify(`${a.brand} ${a.name}`)
  const { data: ex } = await sb.from('perfumes').select('slug').eq('slug', slug).maybeSingle()
  if (ex) return fail(`"${slug}" already exists; use it instead of adding a duplicate.`)
  const row = { slug, brand: a.brand, name: a.name, top_notes: a.top_notes, heart_notes: a.heart_notes, base_notes: a.base_notes, accords: a.accords, gender_lean: a.gender_lean ?? null, is_verified: false, is_hidden: false, images: [] }
  const { error } = await sb.from('perfumes').insert(row)
  if (error) throw error
  return text(`Added ${slug}. It has no picture yet: add one in Superadmin > Perfumes before publishing a post that features it.`)
}))

server.registerTool('perfume_offers', {
  description: `Nightly-checked prices and stock from ${Object.keys(SHOPS).length} Bangladesh shops (${Object.values(SHOPS).map((s) => s.name).join(', ')}) plus active Cloud PerfumeBD seller listings, for catalogue slugs. Offers older than ${OFFER_MAX_AGE_DAYS} days are left out. Use the exact URLs given.`,
  inputSchema: { slugs: z.array(z.string()).min(1).max(8) },
}, safe(async ({ slugs }) => {
  const { data: ps, error } = await sb.from('perfumes').select('id, slug, name, brand').in('slug', slugs)
  if (error) throw error
  const since = new Date(Date.now() - OFFER_MAX_AGE_DAYS * 864e5).toISOString()
  const out = {}
  for (const p of ps ?? []) {
    const [{ data: offers }, { data: listings }] = await Promise.all([
      sb.from('shop_offers').select('shop, title, size_ml, price, in_stock, url, checked_at').eq('perfume_id', p.id).in('status', ['auto', 'approved']).gte('checked_at', since).order('price'),
      sb.from('listings').select('id, user_id, type, bottle_size_ml, price, min_price, decant_options').eq('perfume_id', p.id).eq('status', 'available').eq('is_hidden', false),
    ])
    const ids = [...new Set((listings ?? []).map((l) => l.user_id))]
    const { data: profs } = ids.length ? await sb.from('profiles').select('id, username').in('id', ids) : { data: [] }
    const uname = Object.fromEntries((profs ?? []).map((x) => [x.id, x.username]))
    out[p.slug] = {
      shops: (offers ?? []).map((o) => ({ shop: SHOPS[o.shop]?.name ?? o.shop, title: o.title, size_ml: o.size_ml, price_bdt: o.price, in_stock: o.in_stock, url: o.url, checked: o.checked_at.slice(0, 10) })),
      cloudperfumebd_listings: (listings ?? []).map((l) => ({ url: `${SITE}/perfumes/${uname[l.user_id]}/${l.id}`, type: l.type, size_ml: l.bottle_size_ml, price_bdt: l.price ?? l.min_price })),
    }
  }
  const missing = slugs.filter((s) => !out[s])
  return text({ note: 'Shops not listed for a perfume had no match in the nightly check; say "not found", never "does not exist".', unknown_slugs: missing, ...out })
}))

server.registerTool('shop_search', {
  description: 'LIVE search of the WooCommerce shops (and Aroma House) for a product name. Use when perfume_offers has no or few offers for a perfume that shops should carry, or to double-check a price. Prices are in BDT; sizes of decants are on the product page.',
  inputSchema: { query: z.string().describe('Product name, e.g. "qaed al fursan"') },
}, safe(async ({ query }) => {
  const q = encodeURIComponent(query)
  const ua = { 'user-agent': 'Mozilla/5.0 (compatible; price-check)', accept: 'application/json' }
  const hits = []
  const miss = []
  await Promise.all(Object.entries(SHOPS).map(async ([domain, shop]) => {
    try {
      const url = shop.feed === 'woo' ? `https://${domain}/wp-json/wc/store/v1/products?search=${q}&per_page=12` : `https://${domain}/search/suggest.json?q=${q}&resources[type]=product&resources[limit]=10`
      const r = await fetch(url, { headers: ua, signal: AbortSignal.timeout(20000) })
      if (!r.ok) { miss.push(`${shop.name} (${r.status})`); return }
      const j = await r.json()
      if (shop.feed === 'woo') for (const x of j) hits.push({ shop: shop.name, name: x.name, price_bdt: Number(x.prices?.price) / 10 ** (x.prices?.currency_minor_unit ?? 2), in_stock: x.is_in_stock, variable: x.type === 'variable', url: x.permalink })
      else for (const x of j.resources?.results?.products ?? []) hits.push({ shop: shop.name, name: x.title, price_bdt: Number(x.price), in_stock: x.available, url: `https://${domain}${x.url.split('?')[0]}` })
    } catch (e) { miss.push(`${shop.name} (${e.cause?.code ?? e.name})`) }
  }))
  return text({ checked: today(), results: hits, could_not_read: miss })
}))

server.registerTool('check_links', {
  description: 'Check that outside URLs load (200). 429 means the shop rate-limits scripts (treat as probably fine). Run on every shop link before saving.',
  inputSchema: { urls: z.array(z.string().url()).min(1).max(60) },
}, safe(async ({ urls }) => {
  const res = []
  const queue = [...urls]
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let u; (u = queue.shift());) {
      try {
        const r = await fetch(u, { redirect: 'follow', signal: AbortSignal.timeout(15000), headers: { 'user-agent': 'Mozilla/5.0 (compatible; link-check)' } })
        res.push({ url: u, status: r.status })
      } catch (e) { res.push({ url: u, status: `error: ${e.cause?.code ?? e.name}` }) }
    }
  }))
  return text(res.sort((a, b) => urls.indexOf(a.url) - urls.indexOf(b.url)))
}))

// ---------- images ----------
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const SERIF = "Georgia, 'Times New Roman', serif"
const SANS = "'Segoe UI', Arial, sans-serif"
const chipW = (t, fs) => Math.round(t.length * fs * 0.54 + fs * 1.5)

async function bottle(url, w, h) {
  if (!url) return null
  const r = await fetch(url)
  if (!r.ok) return null
  return sharp(Buffer.from(await r.arrayBuffer())).resize(w, h, { fit: 'inside', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer()
}
function wrap(s, max) {
  const lines = []
  let cur = ''
  for (const w of s.split(' ')) { if ((cur + ' ' + w).trim().length > max) { lines.push(cur); cur = w } else cur = (cur + ' ' + w).trim() }
  return cur ? [...lines, cur] : lines
}

async function coverPng({ kicker, lines, subtitle, ps }) {
  const imgs = await Promise.all(ps.map((p) => bottle(p.images?.[0], 300, 380)))
  const title = lines.map((l, i) => `<text x="70" y="${190 + i * 84}" font-family="${SERIF}" font-weight="700" font-size="${l.toLowerCase() === 'vs' ? 34 : 68}" font-style="${l.toLowerCase() === 'vs' ? 'italic' : 'normal'}" fill="#231a0e">${esc(l)}</text>`).join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fcf7ea"/><stop offset="1" stop-color="#efe0b8"/></linearGradient></defs>
<rect width="1200" height="630" fill="url(#g)"/><text x="70" y="100" font-family="${SANS}" font-weight="700" font-size="22" letter-spacing="3" fill="#8a6a14">${esc(kicker.toUpperCase())}</text>${title}
${wrap(subtitle, 34).slice(0, 3).map((l, i) => `<text x="70" y="${520 + i * 32}" font-family="${SANS}" font-size="24" fill="#4a3c26">${esc(l)}</text>`).join('')}</svg>`
  const comps = []
  let x = 1130
  for (const b of [...imgs].reverse()) {
    if (!b) continue
    const m = await sharp(b).metadata()
    x -= m.width
    comps.push({ input: b, left: Math.max(560, x), top: 630 - m.height - 20 })
    x -= 10
  }
  return sharp(Buffer.from(svg)).composite(comps).png().toBuffer()
}

async function notesPng(ps) {
  const W = 760
  const freq = {}
  for (const p of ps) for (const n of new Set([...p.top_notes, ...p.heart_notes, ...p.base_notes])) freq[n.toLowerCase()] = (freq[n.toLowerCase()] ?? 0) + 1
  let y = 150
  const parts = []
  const comps = []
  for (const p of ps) {
    const top = y
    const bt = await bottle(p.images?.[0], 230, 140)
    if (bt) { const m = await sharp(bt).metadata(); comps.push({ input: bt, left: 72, top: top + 160 - m.height }) }
    const head = `<text x="${bt ? 320 : 72}" y="${top + 105}" font-family="${SERIF}" font-weight="700" font-size="42" fill="#231a0e">${esc(p.name)}</text><text x="${bt ? 320 : 72}" y="${top + 142}" font-family="${SANS}" font-size="22" fill="#6b5a38">${esc(p.brand)}</text>`
    let cy = top + 180
    const tiers = []
    for (const [label, sub, notes] of [['Top', 'opens with', p.top_notes], ['Heart', 'then develops', p.heart_notes], ['Base', 'lingers', p.base_notes]]) {
      if (!notes?.length) continue
      let cx = 212, row = 0
      const chips = notes.map((n) => {
        const w = chipW(n, 26)
        if (cx + w > 690) { cx = 212; row++ }
        const hit = freq[n.toLowerCase()] > 1
        const c = `<rect x="${cx}" y="${cy + 16 + row * 62}" width="${w}" height="50" rx="25" fill="${hit ? '#d9a62e' : '#f3ead0'}" stroke="${hit ? '#a87a10' : '#cdb778'}" stroke-width="2"/><text x="${cx + w / 2}" y="${cy + 49 + row * 62}" text-anchor="middle" font-family="${SANS}" font-weight="${hit ? 700 : 400}" font-size="26" fill="#231a0e">${esc(n)}</text>`
        cx += w + 12
        return c
      }).join('')
      const h = Math.max(100, 32 + (row + 1) * 62)
      tiers.push(`<text x="72" y="${cy + 54}" font-family="${SERIF}" font-weight="700" font-size="28" fill="#231a0e">${label}</text><text x="72" y="${cy + 80}" font-family="${SANS}" font-size="19" fill="#6b5a38">${sub}</text>${chips}<line x1="72" x2="688" y1="${cy + h}" y2="${cy + h}" stroke="#d8c48d" stroke-dasharray="4 4"/>`)
      cy += h
    }
    const acc = (p.accords ?? []).slice(0, 5).join(', ')
    const bottomY = cy + 44
    parts.push(`<rect x="40" y="${top}" width="680" height="${bottomY + 24 - top}" rx="24" fill="#ffffff" fill-opacity="0.55" stroke="#d8c48d" stroke-width="2"/>${head}<line x1="72" x2="688" y1="${top + 170}" y2="${top + 170}" stroke="#d8c48d" stroke-width="2"/>${tiers.join('')}<text x="72" y="${bottomY}" font-family="${SANS}" font-size="23" fill="#4a3c26"><tspan font-weight="700" fill="#231a0e">Main accords:&#160;</tspan>${esc(acc)}</text>`)
    y = bottomY + 24 + 28
  }
  const H = y + 10
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fcf7ea"/><stop offset="1" stop-color="#efe0b8"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#g)"/>
<text x="40" y="70" font-family="${SERIF}" font-weight="700" font-size="46" fill="#231a0e">Notes breakdown</text><text x="40" y="108" font-family="${SANS}" font-size="23" fill="#4a3c26">Top notes come first, heart notes next, base notes last. Gold = shared.</text>${parts.join('')}</svg>`
  return sharp(Buffer.from(svg)).composite(comps).png().toBuffer()
}

server.registerTool('make_images', {
  description: 'Make the cover (1200x630) and notes-breakdown diagram from catalogue data and pictures. Saves cover.png and notes-breakdown.png in content/blog-drafts/img/<slug>/ and shows previews. Look at the previews and re-run with different text if something is cut off.',
  inputSchema: {
    slug: z.string(), perfume_slugs: z.array(z.string()).min(1).max(3),
    kicker: z.string().describe('Short label above the title, e.g. "Lattafa, compared"'),
    lines: z.array(z.string()).min(1).max(5).describe('Cover title lines, e.g. ["Rave Now","vs","Qaed Al Fursan"]'),
    subtitle: z.string().describe('One short line under the title, no source names'),
  },
}, safe(async ({ slug, perfume_slugs, kicker, lines, subtitle }) => {
  const { data } = await sb.from('perfumes').select('slug, brand, name, top_notes, heart_notes, base_notes, accords, images').in('slug', perfume_slugs)
  const ps = perfume_slugs.map((s) => data?.find((p) => p.slug === s)).filter(Boolean)
  if (ps.length !== perfume_slugs.length) return fail(`unknown catalogue slug in ${perfume_slugs.join(', ')}`)
  const dir = resolve(DRAFTS, 'img', slug)
  mkdirSync(dir, { recursive: true })
  const [cover, notes] = [await coverPng({ kicker, lines, subtitle, ps }), await notesPng(ps)]
  writeFileSync(resolve(dir, 'cover.png'), cover)
  writeFileSync(resolve(dir, 'notes-breakdown.png'), notes)
  const prev = async (b, w) => (await sharp(b).resize({ width: w }).png().toBuffer()).toString('base64')
  return {
    content: [
      { type: 'text', text: `Saved img/${slug}/cover.png and img/${slug}/notes-breakdown.png. Check both previews. Embed the diagram with ![alt](./img/${slug}/notes-breakdown.png); front matter cover_image_url is ./img/${slug}/cover.png` },
      { type: 'image', data: await prev(cover, 900), mimeType: 'image/png' },
      { type: 'image', data: await prev(notes, 600), mimeType: 'image/png' },
    ],
  }
}))

// ---------- lint, save, publish ----------
async function lintAll(markdown) {
  const { meta, body } = splitDraft(markdown)
  const { errors, warnings } = lintStatic(meta, body)
  const tagged = meta.fragrance_slugs ?? []
  const linked = linkedSlugs(body, FRAGRANCE_HREF)
  const all = [...new Set([...tagged, ...linked])]
  if (all.length) {
    const { data } = await sb.from('perfumes').select('slug, is_hidden, images, top_notes, heart_notes, base_notes').in('slug', all)
    for (const s of all) {
      const p = data?.find((x) => x.slug === s)
      if (!p) { errors.push(`perfume "${s}" is not in the catalogue (use find_perfumes / add_perfume)`); continue }
      if (p.is_hidden) errors.push(`perfume "${s}" is hidden in the catalogue`)
      if (![...p.top_notes, ...p.heart_notes, ...p.base_notes].length) errors.push(`perfume "${s}" has no notes`)
      if (!(p.images ?? []).length) warnings.push(`perfume "${s}" has no picture`)
      if (!tagged.includes(s)) errors.push(`"${s}" is linked in the text but missing from fragrance_slugs`)
      if (!linked.includes(s)) errors.push(`"${s}" is in fragrance_slugs but never linked in the text`)
    }
  }
  const blogs = linkedSlugs(body, BLOG_HREF).filter((s) => s !== meta.slug)
  if (blogs.length) {
    const { data } = await sb.from('blog_posts').select('slug, status').in('slug', blogs)
    for (const s of blogs) {
      const p = data?.find((x) => x.slug === s)
      if (!p) errors.push(`internal link /blog/${s} does not exist`)
      else if (p.status !== 'published') warnings.push(`internal link /blog/${s} is ${p.status}, not live`)
    }
  }
  for (const f of [meta.cover_image_url, ...[...body.matchAll(/^!\[[^\]]*\]\(([^)\s]+)\)\s*$/gm)].map((m) => m[1])]) {
    if (f && !/^https?:/.test(f) && !existsSync(resolve(DRAFTS, f))) errors.push(`image file missing: ${f} (run make_images)`)
  }
  return { meta, errors, warnings }
}

server.registerTool('lint_draft', {
  description: 'Check a full draft (JSON front matter + Markdown) against every blog rule without saving. Fix all errors first.',
  inputSchema: { markdown: z.string() },
}, safe(async ({ markdown }) => {
  const { errors, warnings } = await lintAll(markdown)
  return text({ ok: errors.length === 0, errors, warnings })
}))

server.registerTool('save_draft', {
  description: 'Lint and save the post as a DRAFT on the site (never publishes). Refuses while there are errors. Returns the superadmin edit link.',
  inputSchema: { markdown: z.string().describe('Whole file: --- JSON front matter --- then Markdown body'), force: z.boolean().optional().describe('Needed only to overwrite a post that is already published (turns it back into a draft)') },
}, safe(async ({ markdown, force }) => {
  const { meta, errors, warnings } = await lintAll(markdown)
  if (errors.length) return fail(`Not saved. Fix these first:\n- ${errors.join('\n- ')}${warnings.length ? `\n\nWarnings:\n- ${warnings.join('\n- ')}` : ''}`)
  mkdirSync(DRAFTS, { recursive: true })
  const file = resolve(DRAFTS, `${meta.slug}.md`)
  writeFileSync(file, markdown)
  const { stdout } = await run(process.execPath, ['scripts/blog/upsert-draft.mjs', file, ...(force ? ['--force'] : [])], { cwd: APP })
  return text(`${stdout.trim()}\nWarnings: ${warnings.length ? warnings.join('; ') : 'none'}\nThe file is also at ${file}`)
}))

server.registerTool('publish_post', {
  description: 'Publish a saved draft and refresh the live pages. ONLY call after the user has explicitly said to publish this post. Returns the live URL after checking it loads.',
  inputSchema: { slug: z.string(), confirm: z.literal(true).describe('Must be true: the user said to publish') },
}, safe(async ({ slug }) => {
  const { data: post } = await sb.from('blog_posts').select('id, status, published_at, fragrance_slugs, cover_image_url').eq('slug', slug).maybeSingle()
  if (!post) return fail(`no post with slug ${slug}; save_draft first`)
  if (!post.cover_image_url) return fail('post has no cover image')
  const { error } = await sb.from('blog_posts').update({ status: 'published', published_at: post.published_at ?? new Date().toISOString() }).eq('id', post.id)
  if (error) throw error
  const paths = ['/blog', `/blog/${slug}`, '/sitemap.xml', ...(post.fragrance_slugs ?? []).map((s) => `/fragrance/${s}`)]
  const r = await fetch(`${SITE}/api/refresh`, { method: 'POST', headers: { authorization: `Bearer ${env.CRON_SECRET}`, 'content-type': 'application/json' }, body: JSON.stringify({ paths }) })
  let live = 0
  for (let i = 0; i < 4 && live !== 200; i++) { live = (await fetch(`${SITE}/blog/${slug}`)).status; if (live !== 200) await new Promise((s) => setTimeout(s, 2500)) }
  return text({ published: true, url: `${SITE}/blog/${slug}`, live_status: live, refresh_status: r.status })
}))

await server.connect(new StdioServerTransport())
console.error('cloudperfume-blog MCP ready')
