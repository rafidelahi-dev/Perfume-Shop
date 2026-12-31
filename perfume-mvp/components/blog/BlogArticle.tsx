import Link from 'next/link'
import ArticleBody from './ArticleBody'
import { jsonLd } from '@/lib/jsonLd'
import { isEditorialAuthor } from '@/lib/site'
import { listingFilter } from '@/lib/listingMatch'
import type { SupabaseClient } from '@supabase/supabase-js'
import Header from '@/components/Header'
import Footer from '@/components/Footer'
import NextImage from 'next/image'
import { renderToHTMLString } from '@tiptap/static-renderer/pm/html-string'
import StarterKit from '@tiptap/starter-kit'
import Image from '@tiptap/extension-image'
import { Table, TableRow, TableHeader, TableCell } from '@tiptap/extension-table'
import BlogPostCard from '@/components/blog/BlogPostCard'
import BlogShare from '@/components/blog/BlogShare'
import BlogViewPing from '@/components/blog/BlogViewPing'
import { enhanceArticleHtml, readMinutes } from '@/lib/blogHtml'
import type { FaqItem } from '@/lib/blogPostExtras'

export const SITE_URL = 'https://www.cloudperfumebd.com'

/** Columns both the public page and the admin preview must select. */
export const ARTICLE_SELECT = `
  id, slug, title, excerpt, meta_title, meta_description, faq, fragrance_slugs, content, cover_image_url, published_at, updated_at,
  profiles(display_name, username, bio),
  blog_post_categories(blog_categories(name, slug)),
  blog_post_tags(blog_tags(name, slug))
`

async function fetchFeatured(supabase: SupabaseClient, slugs: string[]) {
  if (slugs.length === 0) return []
  const { data: perfumes } = await supabase
    .from('perfumes')
    .select('slug, name, brand, search_terms')
    .in('slug', slugs)
  if (!perfumes) return []
  const rows = await Promise.all(
    perfumes.map(async (p: any) => {
      const { data } = await supabase
        .from('listings')
        .select('price, min_price, type')
        .or(listingFilter({ ...p, search_terms: p.search_terms ?? [] }))
        .eq('is_hidden', false)
        .eq('status', 'available')
        .limit(50)
      const prices = (data ?? [])
        .map((l: any) => Number(l.type === 'decant' ? l.min_price : l.price))
        .filter((n) => Number.isFinite(n) && n > 0)
      return { slug: p.slug as string, name: p.name as string, brand: p.brand as string, count: prices.length, lowest: prices.length ? Math.min(...prices) : 0 }
    })
  )
  return slugs.map((s) => rows.find((r) => r.slug === s)).filter((r): r is NonNullable<typeof r> => !!r)
}

type RelatedPost = {
  slug: string; title: string; excerpt: string; cover_image_url: string | null; published_at: string | null; category?: string | null
}

async function fetchRelated(
  supabase: SupabaseClient, id: string, catSlugs: string[], tagSlugs: string[], fragSlugs: string[]
): Promise<RelatedPost[]> {
  const { data } = await supabase
    .from('blog_posts')
    .select(`
      id, slug, title, excerpt, cover_image_url, published_at, fragrance_slugs,
      blog_post_categories(blog_categories(slug, name)),
      blog_post_tags(blog_tags(slug))
    `)
    .eq('status', 'published')
    .neq('id', id)
    .order('published_at', { ascending: false })
    .limit(50)
  const scored = ((data ?? []) as any[]).map((p) => {
    const pc: string[] = (p.blog_post_categories ?? []).map((c: any) => c.blog_categories?.slug)
    const pt: string[] = (p.blog_post_tags ?? []).map((t: any) => t.blog_tags?.slug)
    const pf: string[] = p.fragrance_slugs ?? []
    const score =
      pf.filter((s) => fragSlugs.includes(s)).length * 3 +
      pt.filter((s) => tagSlugs.includes(s)).length * 2 +
      pc.filter((s) => catSlugs.includes(s)).length
    return { p: { ...p, category: p.blog_post_categories?.[0]?.blog_categories?.name ?? null } as RelatedPost, score }
  })
  return scored.filter((x) => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 3).map((x) => x.p)
}

/**
 * The visitor-facing article. Used by /blog/[slug] and by the superadmin preview,
 * so a preview can never drift from what readers see.
 * preview=true skips the view counter and the structured data.
 */
export default async function BlogArticle({
  post, supabase, preview = false,
}: { post: any; supabase: SupabaseClient; preview?: boolean }) {
  const rawHtml = renderToHTMLString({
    content: post.content as any,
    extensions: [StarterKit, Image, Table, TableRow, TableHeader, TableCell],
  })

  const { html, toc } = enhanceArticleHtml(rawHtml)
  const plainText = html.replace(/<[^>]+>/g, ' ')
  const minutes = readMinutes(html)
  const postUrl = `${SITE_URL}/blog/${post.slug}`
  const articleLang = /[ঀ-৿]/.test(`${post.title} ${plainText}`) ? 'bn' : 'en'

  const categories: { name: string; slug: string }[] =
    post.blog_post_categories?.map((c: any) => c.blog_categories).filter(Boolean) ?? []
  const tags: { name: string; slug: string }[] =
    post.blog_post_tags?.map((t: any) => t.blog_tags).filter(Boolean) ?? []
  // Our own posts show the site as the author, not the account that saved them.
  const author = isEditorialAuthor(post.profiles?.username) ? null : post.profiles
  const faq: FaqItem[] = Array.isArray(post.faq) ? post.faq : []
  const fragranceSlugs: string[] = post.fragrance_slugs ?? []
  const [featured, related] = await Promise.all([
    fetchFeatured(supabase, fragranceSlugs),
    fetchRelated(supabase, post.id, categories.map((c) => c.slug), tags.map((t) => t.slug), fragranceSlugs),
  ])
  const updatedAt = post.updated_at as string | null
  const showUpdated =
    !!updatedAt && !!post.published_at &&
    new Date(updatedAt).getTime() - new Date(post.published_at).getTime() > 24 * 3600 * 1000

  const articleSchema = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.meta_description?.trim() || post.excerpt,
    inLanguage: articleLang,
    ...(post.cover_image_url && { image: [post.cover_image_url] }),
    ...(post.published_at && { datePublished: post.published_at }),
    ...(post.updated_at && { dateModified: post.updated_at }),
    author: author?.display_name
      ? {
          '@type': 'Person',
          name: author.display_name,
          ...(author.username && { url: `${SITE_URL}/perfumes/${author.username}` }),
        }
      : { '@type': 'Organization', name: 'Cloud PerfumeBD', url: SITE_URL },
    publisher: {
      '@type': 'Organization',
      name: 'Cloud PerfumeBD',
      url: SITE_URL,
      logo: { '@type': 'ImageObject', url: `${SITE_URL}/logo.png` },
    },
    mainEntityOfPage: `${SITE_URL}/blog/${post.slug}`,
    ...(categories.length > 0 && { articleSection: categories.map((c) => c.name) }),
    ...(tags.length > 0 && { keywords: tags.map((t) => t.name).join(', ') }),
  }

  const faqSchema = faq.length > 0 && {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  }

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: 'Blog', item: `${SITE_URL}/blog` },
      { '@type': 'ListItem', position: 3, name: post.title, item: `${SITE_URL}/blog/${post.slug}` },
    ],
  }

  return (
    <>
      {!preview && (
        <>
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: jsonLd(articleSchema) }}
          />
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbSchema) }}
          />
          {faqSchema && (
            <script
              type="application/ld+json"
              dangerouslySetInnerHTML={{ __html: jsonLd(faqSchema) }}
            />
          )}
          <BlogViewPing slug={post.slug} />
        </>
      )}
      <Header />
      <main className="min-h-screen bg-[#fdfbf7] pt-24 pb-20">
        <article lang={articleLang} className="mx-auto max-w-3xl px-4 sm:px-6">
          {/* Meta */}
          <div className="mb-6">
            {categories.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-3">
                {categories.map((c) => (
                  <Link key={c.slug} href={`/blog?category=${c.slug}`}
                    className="text-xs font-semibold uppercase tracking-widest text-[#d4af37] hover:underline">
                    {c.name}
                  </Link>
                ))}
              </div>
            )}
            <h1 className="text-3xl sm:text-4xl font-serif font-bold text-[#1a1a1a] leading-tight mb-4">
              {post.title}
            </h1>
            <div className="flex items-center gap-3 text-sm text-gray-500">
              <span>By {author?.display_name || 'Cloud PerfumeBD'}</span>
              {post.published_at && (
                <>
                  <span>·</span>
                  <time dateTime={post.published_at}>
                    {new Date(post.published_at).toLocaleDateString('en-BD', {
                      day: 'numeric', month: 'long', year: 'numeric',
                    })}
                  </time>
                </>
              )}
              <span>·</span>
              <span>{minutes} min read</span>
            </div>
            {showUpdated && updatedAt && (
              <p className="mt-2 text-xs text-gray-400">
                Last updated{' '}
                <time dateTime={updatedAt}>
                  {new Date(updatedAt).toLocaleDateString('en-BD', { day: 'numeric', month: 'long', year: 'numeric' })}
                </time>
              </p>
            )}
            <div className="mt-4"><BlogShare url={postUrl} title={post.title} slug={post.slug} /></div>
          </div>

          {/* Cover */}
          {post.cover_image_url && (
            <div className="relative w-full aspect-[1200/630] rounded-2xl overflow-hidden mb-8">
              <NextImage
                src={post.cover_image_url}
                alt={post.title}
                fill
                priority
                sizes="(max-width: 768px) 100vw, 768px"
                className="object-cover"
              />
            </div>
          )}

          {/* Contents */}
          {toc.length >= 3 && (
            <nav aria-label="Contents" className="mb-8 rounded-2xl border border-gray-200 bg-white p-5">
              <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-gray-400">In this article</p>
              <ol className="space-y-1.5 text-sm">
                {toc.map((t, i) => (
                  <li key={t.id} className="flex gap-2">
                    <span className="w-5 shrink-0 text-[#d4af37]">{i + 1}.</span>
                    <a href={`#${t.id}`} className="text-gray-700 hover:text-[#1a1a1a] hover:underline">{t.text}</a>
                  </li>
                ))}
              </ol>
            </nav>
          )}

          {/* Perfumes in this article, near the top so readers see live prices early */}
          {featured.length > 0 && (
            <section className="mb-8">
              <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-gray-400">Perfumes in this article</p>
              <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
                {featured.map((f) => (
                  <Link key={f.slug} href={`/fragrance/${f.slug}`}
                    className="w-56 shrink-0 snap-start rounded-xl border border-gray-200 bg-white p-3 transition-colors hover:border-[#d4af37]">
                    <p className="text-[11px] uppercase tracking-widest text-gray-400">{f.brand}</p>
                    <p className="truncate font-serif font-semibold text-[#1a1a1a]">{f.name}</p>
                    <p className="mt-0.5 text-xs text-gray-500">
                      {f.count > 0 ? `${f.count} listing${f.count > 1 ? 's' : ''} from ৳${f.lowest.toLocaleString('en-BD')}` : 'No listings yet'}
                    </p>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Content */}
          <ArticleBody
            className="prose prose-gray max-w-none prose-a:text-[#d4af37] prose-img:rounded-xl prose-table:w-full prose-th:border prose-th:border-gray-200 prose-th:bg-gray-50 prose-th:px-3 prose-th:py-2 prose-td:border prose-td:border-gray-200 prose-td:px-3 prose-td:py-2 prose-h2:scroll-mt-24"
            html={html}
          />

          {/* FAQ */}
          {faq.length > 0 && (
            <section className="mt-12">
              <h2 className="mb-4 text-2xl font-bold text-[#1a1a1a] [font-family:var(--font-body)]">FAQ</h2>
              <div className="space-y-3">
                {faq.map((f, i) => (
                  <details key={i} className="rounded-xl border border-gray-200 bg-white px-4 py-3">
                    <summary className="cursor-pointer font-medium text-[#1a1a1a]">{f.q}</summary>
                    <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-gray-600">{f.a}</p>
                  </details>
                ))}
              </div>
            </section>
          )}

          {/* Next step */}
          <section className="mt-12 grid gap-3 sm:grid-cols-2">
            <Link href="/perfumes" className="rounded-2xl bg-[#1a1a1a] p-5 text-white transition-opacity hover:opacity-90">
              <p className="text-xs uppercase tracking-widest text-[#d4af37]">Try before a full bottle</p>
              <p className="mt-1 font-serif text-lg">Browse decants and bottles from sellers in Bangladesh →</p>
            </Link>
            <Link href="/join" className="rounded-2xl border border-[#d4af37]/40 bg-white p-5 transition-colors hover:border-[#d4af37]">
              <p className="text-xs uppercase tracking-widest text-[#d4af37]">Have bottles to sell?</p>
              <p className="mt-1 font-serif text-lg text-[#1a1a1a]">Post them free on Cloud PerfumeBD →</p>
            </Link>
          </section>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <span className="text-sm text-gray-500">Found it useful? Share it:</span>
            <BlogShare url={postUrl} title={post.title} slug={post.slug} />
          </div>

          {/* Tags */}
          {tags.length > 0 && (
            <div className="mt-10 flex flex-wrap gap-2">
              {tags.map((t) => (
                <Link key={t.slug} href={`/blog?tag=${t.slug}`}
                  className="px-3 py-1 rounded-full text-xs font-medium border border-gray-200 text-gray-600 hover:border-[#d4af37] transition-colors">
                  #{t.name}
                </Link>
              ))}
            </div>
          )}

          {/* Author */}
          {!author?.display_name && (
            <aside className="mt-12 rounded-2xl border border-gray-200 bg-white p-5">
              <p className="text-xs uppercase tracking-widest text-gray-400">Written by</p>
              <p className="font-serif text-lg font-semibold text-[#1a1a1a]">The Cloud PerfumeBD team</p>
              <p className="mt-1 text-sm text-gray-600">Fragrance buyers and sellers in Bangladesh, writing about what actually works in our heat, humidity and budgets.</p>
            </aside>
          )}
          {author?.display_name && (
            <aside className="mt-12 rounded-2xl border border-gray-200 bg-white p-5">
              <p className="text-xs uppercase tracking-widest text-gray-400">Written by</p>
              <p className="font-serif text-lg font-semibold text-[#1a1a1a]">
                {author.username ? (
                  <Link href={`/perfumes/${author.username}`} className="hover:underline">{author.display_name}</Link>
                ) : author.display_name}
              </p>
              {author.bio && <p className="mt-1 text-sm text-gray-600">{author.bio}</p>}
            </aside>
          )}
        </article>

        {related.length > 0 && (
          <section className="mx-auto mt-14 max-w-5xl px-4 sm:px-6">
            <h2 className="mb-4 font-serif text-2xl font-bold text-[#1a1a1a]">Related posts</h2>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((r) => (
                <BlogPostCard key={r.slug} slug={r.slug} title={r.title} excerpt={r.excerpt}
                  cover_image_url={r.cover_image_url} published_at={r.published_at} category={r.category} />
              ))}
            </div>
          </section>
        )}
      </main>
      <Footer />
    </>
  )
}
