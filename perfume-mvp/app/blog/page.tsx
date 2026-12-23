import { createClient } from '@supabase/supabase-js'
import type { Metadata } from 'next'
import Header from '@/components/Header'
import Footer from '@/components/Footer'
import BlogList from '@/components/blog/BlogList'
import BlogListView, { type BlogListPost } from '@/components/blog/BlogListView'
import { Suspense } from 'react'

export const revalidate = 3600

export const metadata: Metadata = {
  title: 'Fragrance Blog — Guides & Reviews for Bangladesh',
  description: 'Fragrance guides, reviews, and news from the Cloud PerfumeBD community.',
  alternates: { canonical: 'https://www.cloudperfumebd.com/blog' },
}

function publicClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

export default async function BlogPage() {
  const supabase = publicClient()

  const [postsResult, catsResult, tagsResult] = await Promise.all([
    supabase
      .from('blog_posts')
      .select(`
        id, slug, title, excerpt, cover_image_url, published_at,
        blog_post_categories(blog_categories(id, name, slug)),
        blog_post_tags(blog_tags(id, name, slug))
      `)
      .eq('status', 'published')
      .order('published_at', { ascending: false }),
    supabase.from('blog_categories').select('id, name, slug').order('name'),
    supabase.from('blog_tags').select('id, name, slug').order('name'),
  ])

  const error = postsResult.error ?? catsResult.error ?? tagsResult.error
  if (error) throw new Error(`blog list: ${error.message}`)
  const list = {
    posts: postsResult.data as unknown as BlogListPost[],
    categories: catsResult.data ?? [],
    tags: tagsResult.data ?? [],
  }

  return (
    <>
      <Header />
      <main className="min-h-screen bg-[#fdfbf7] pt-28 pb-20 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl">
          <div className="mb-10">
            <p className="text-xs uppercase tracking-widest text-[#d4af37] font-semibold mb-2">Blog</p>
            <h1 className="text-4xl font-serif font-bold text-[#1a1a1a] sm:text-5xl">Fragrance Blog</h1>
            <p className="mt-3 max-w-xl text-gray-500">Honest guides for buying, testing and wearing perfume in Bangladesh: heat, humidity, budgets and fakes included.</p>
          </div>

          <Suspense fallback={<BlogListView {...list} />}>
            <BlogList {...list} />
          </Suspense>
        </div>
      </main>
      <Footer />
    </>
  )
}
