import { notFound } from 'next/navigation'
import { createClient } from '@supabase/supabase-js'
import type { Metadata } from 'next'
import { fetchAllRows } from '@/lib/fetchAllRows'
import { isEditorialAuthor } from '@/lib/site'
import BlogArticle, { ARTICLE_SELECT, SITE_URL } from '@/components/blog/BlogArticle'

export const revalidate = 3600

export async function generateStaticParams() {
  const db = publicClient()
  return fetchAllRows<{ slug: string }>((from, to) =>
    db.from('blog_posts').select('slug').eq('status', 'published').order('slug').range(from, to)
  )
}

function publicClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const supabase = publicClient()
  const { data, error } = await supabase
    .from('blog_posts')
    .select('title, excerpt, meta_title, meta_description, cover_image_url, published_at, updated_at, profiles(display_name, username)')
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle()

  if (error) throw new Error(`blog post: ${error.message}`)
  if (!data) return { title: 'Not Found' }

  const seoTitle = data.meta_title?.trim() || data.title
  const seoDescription = data.meta_description?.trim() || data.excerpt
  const isBangla = /[ঀ-৿]/.test(`${data.title} ${seoDescription}`)
  // Crawler-friendly 1200x630 JPEG made from the cover; without a cover the generated opengraph-image card is used.
  const shareImage = data.cover_image_url ? `${SITE_URL}/blog/${slug}/share` : null
  const profile = data.profiles as unknown as { display_name: string | null; username: string | null } | null
  const authorName = isEditorialAuthor(profile?.username) ? null : profile?.display_name

  return {
    title: seoTitle,
    description: seoDescription,
    alternates: { canonical: `${SITE_URL}/blog/${slug}` },
    openGraph: {
      title: seoTitle,
      description: seoDescription,
      type: 'article',
      url: `${SITE_URL}/blog/${slug}`,
      siteName: 'Cloud PerfumeBD',
      locale:isBangla ? 'bn_BD' : 'en_US',
      ...(data.published_at && { publishedTime: data.published_at }),
      ...(data.updated_at && { modifiedTime: data.updated_at }),
      ...(authorName && { authors: [authorName] }),
      ...(shareImage && { images: [{ url: shareImage, width: 1200, height: 630, alt: seoTitle }] }),
    },
    twitter: {
      card: 'summary_large_image',
      title: seoTitle,
      description: seoDescription,
      ...(shareImage && { images: [shareImage] }),
    },
  }
}

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params
  const supabase = publicClient()

  const { data: post, error } = await supabase
    .from('blog_posts')
    .select(ARTICLE_SELECT)
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle()

  // Throw so a database hiccup is never cached as a missing article.
  if (error) throw new Error(`blog post: ${error.message}`)
  if (!post) notFound()

  return <BlogArticle post={post} supabase={supabase} />
}
