#!/usr/bin/env node
// Save a Markdown article (JSON front matter) into the blog as a DRAFT. Never publishes.
// Usage: node scripts/blog/upsert-draft.mjs content/blog/drafts/my-post.md [--force]
//   --force  allow overwriting a post that is no longer a draft (it is set back to draft).
// Front matter: { "title", "slug", "excerpt", "meta_title"?, "meta_description"?, "author" (username),
//   "cover_image_url"? (URL or local path), "categories"?: [slug], "tags"?: [slug],
//   "fragrance_slugs"?: [slug], "faq"?: [{ "q", "a" }] }
// Local image paths (cover or ![alt](./x.png)) are uploaded to the blog-images bucket.
import { readFileSync, existsSync } from 'node:fs'
import { dirname, resolve, basename } from 'node:path'
import { createClient } from '@supabase/supabase-js'
import { mdToTiptap, splitDraft } from '../../lib/mdToTiptap.mjs'

const [file, ...flags] = process.argv.slice(2)
if (!file) { console.error('Usage: node scripts/blog/upsert-draft.mjs <draft.md> [--force]'); process.exit(1) }
const force = flags.includes('--force')

const env = Object.fromEntries(
  readFileSync(resolve(import.meta.dirname, '../../.env.local'), 'utf8').split('\n')
    .map((l) => l.match(/^([A-Z0-9_]+)=(.*)$/)).filter(Boolean).map((m) => [m[1], m[2].trim().replace(/^["']|["']$/g, '')])
)
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const fail = (msg) => { console.error(`✗ ${msg}`); process.exit(1) }

const { meta, body } = splitDraft(readFileSync(file, 'utf8'))
for (const k of ['title', 'slug', 'excerpt', 'author']) if (!meta[k]) fail(`front matter needs "${k}"`)
if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(meta.slug)) fail('slug must be lowercase-words-with-dashes')

const baseDir = dirname(resolve(file))
async function upload(src) {
  if (/^https?:\/\//.test(src)) return src
  const path = resolve(baseDir, src)
  if (!existsSync(path)) fail(`image not found: ${src}`)
  const key = `drafts/${meta.slug}/${basename(path)}`
  const type = path.endsWith('.png') ? 'image/png' : path.endsWith('.webp') ? 'image/webp' : 'image/jpeg'
  const { error } = await sb.storage.from('blog-images').upload(key, readFileSync(path), { contentType: type, upsert: true })
  if (error) fail(`upload ${src}: ${error.message}`)
  return sb.storage.from('blog-images').getPublicUrl(key).data.publicUrl
}

const content = mdToTiptap(body)
for (const node of content.content) if (node.type === 'image') node.attrs.src = await upload(node.attrs.src)
const cover = meta.cover_image_url ? await upload(meta.cover_image_url) : null

const { data: author } = await sb.from('profiles').select('id').eq('username', meta.author).maybeSingle()
if (!author) fail(`no profile with username "${meta.author}"`)

async function ids(table, slugs = []) {
  if (!slugs.length) return []
  const { data } = await sb.from(table).select('id, slug').in('slug', slugs)
  const missing = slugs.filter((s) => !data?.some((r) => r.slug === s))
  if (missing.length) {
    const { data: all } = await sb.from(table).select('slug')
    fail(`unknown ${table} ${missing.join(', ')}. Existing: ${all.map((r) => r.slug).join(', ')}`)
  }
  return data.map((r) => r.id)
}
const categoryIds = await ids('blog_categories', meta.categories)
const tagIds = await ids('blog_tags', meta.tags)

const row = {
  title: meta.title, slug: meta.slug, excerpt: meta.excerpt,
  meta_title: meta.meta_title ?? null, meta_description: meta.meta_description ?? null,
  faq: (meta.faq ?? []).filter((f) => f?.q && f?.a), fragrance_slugs: meta.fragrance_slugs ?? [],
  content, cover_image_url: cover, author_id: author.id, status: 'draft',
}

const { data: existing } = await sb.from('blog_posts').select('id, status').eq('slug', meta.slug).maybeSingle()
if (existing && existing.status !== 'draft' && !force) fail(`"${meta.slug}" is ${existing.status}; re-run with --force to turn it back into a draft`)
const { data: post, error } = existing
  ? await sb.from('blog_posts').update({ ...row, updated_at: new Date().toISOString() }).eq('id', existing.id).select('id').single()
  : await sb.from('blog_posts').insert(row).select('id').single()
if (error) fail(error.message)

await sb.from('blog_post_categories').delete().eq('post_id', post.id)
await sb.from('blog_post_tags').delete().eq('post_id', post.id)
if (categoryIds.length) await sb.from('blog_post_categories').insert(categoryIds.map((category_id) => ({ post_id: post.id, category_id })))
if (tagIds.length) await sb.from('blog_post_tags').insert(tagIds.map((tag_id) => ({ post_id: post.id, tag_id })))

console.log(`✓ Draft saved: "${meta.title}" (${existing ? 'updated' : 'new'})`)
console.log(`  Review & publish: /superadmin/blog/${post.id}/edit`)
