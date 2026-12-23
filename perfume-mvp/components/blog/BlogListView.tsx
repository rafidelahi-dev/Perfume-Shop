import Link from 'next/link'
import BlogPostCard from './BlogPostCard'

type Term = { id: string; name: string; slug: string }

export type BlogListPost = {
  id: string
  slug: string
  title: string
  excerpt: string
  cover_image_url: string | null
  published_at: string | null
  blog_post_categories: { blog_categories: Term | null }[]
  blog_post_tags: { blog_tags: Term | null }[]
}

export type BlogListProps = { posts: BlogListPost[]; categories: Term[]; tags: Term[] }

export default function BlogListView({ posts, categories, tags, category, tag }: BlogListProps & { category?: string; tag?: string }) {
  const filtered = posts.filter(
    (p) =>
      (!category || p.blog_post_categories.some((c) => c.blog_categories?.slug === category)) &&
      (!tag || p.blog_post_tags.some((t) => t.blog_tags?.slug === tag))
  )

  return (
    <>
      {/* Filters */}
      {(categories.length > 0 || tag) && (
        <div className="flex flex-wrap gap-2 mb-8">
          <Link
            href="/blog"
            className={`px-3 py-1 rounded-full text-sm font-medium border transition-colors ${!category && !tag ? 'bg-[#1a1a1a] text-white border-[#1a1a1a]' : 'border-gray-300 text-gray-600 hover:border-[#d4af37]'}`}
          >
            All
          </Link>
          {tag && (
            <span className="rounded-full border border-[#1a1a1a]/30 bg-[#1a1a1a]/10 px-3 py-1 text-sm font-medium text-[#1a1a1a]">#{tags.find((t) => t.slug === tag)?.name ?? tag}</span>
          )}
          {categories.map((c) => (
            <Link
              key={c.id}
              href={`/blog?category=${c.slug}`}
              className={`px-3 py-1 rounded-full text-sm font-medium border transition-colors ${category === c.slug ? 'bg-[#d4af37] text-[#1a1a1a] border-[#d4af37]' : 'border-gray-300 text-gray-600 hover:border-[#d4af37]'}`}
            >
              {c.name}
            </Link>
          ))}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="text-center py-24 text-gray-400">
          <p className="text-lg font-light">No articles yet. Check back soon.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((post, i) => {
            const featured = i === 0 && !category && !tag
            const cat = post.blog_post_categories?.[0]?.blog_categories?.name ?? null
            return featured ? (
              <div key={post.id} className="sm:col-span-2 lg:col-span-3">
                <BlogPostCard slug={post.slug} title={post.title} excerpt={post.excerpt}
                  cover_image_url={post.cover_image_url} published_at={post.published_at} category={cat} featured />
              </div>
            ) : (
              <BlogPostCard
                key={post.id}
                slug={post.slug}
                title={post.title}
                excerpt={post.excerpt}
                cover_image_url={post.cover_image_url}
                published_at={post.published_at}
                category={cat}
              />
            )
          })}
        </div>
      )}
    </>
  )
}
