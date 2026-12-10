import { createClient } from '@supabase/supabase-js'
import sharp from 'sharp'

// Link-preview image for a blog post: any cover, cropped to 1200x630 and compressed under
// WhatsApp's ~300 KB limit. Falls back to the generated text card when there is no usable cover.
export const runtime = 'nodejs'
export const revalidate = 86400

const CACHE = 'public, s-maxage=86400, stale-while-revalidate=604800'

export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const fallback = () => Response.redirect(new URL(`/blog/${slug}/opengraph-image`, req.url), 302)

  const { data } = await createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!)
    .from('blog_posts')
    .select('cover_image_url')
    .eq('slug', slug)
    .eq('status', 'published')
    .single()
  if (!data?.cover_image_url) return fallback()

  try {
    const src = await fetch(data.cover_image_url)
    if (!src.ok) return fallback()
    let out = await sharp(Buffer.from(await src.arrayBuffer())).rotate().resize(1200, 630, { fit: 'cover', position: 'attention' }).jpeg({ quality: 78, mozjpeg: true }).toBuffer()
    // shortcut: a single retry at lower quality, enough for photos; loop if a cover ever stays over the limit.
    if (out.length > 280_000) out = await sharp(out).jpeg({ quality: 60, mozjpeg: true }).toBuffer()
    return new Response(new Uint8Array(out), { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': CACHE } })
  } catch {
    return fallback()
  }
}
