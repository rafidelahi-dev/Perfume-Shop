import Link from 'next/link'
import Image from 'next/image'
import BlogCover from './BlogCover'

type Props = {
  slug: string
  title: string
  excerpt: string
  cover_image_url: string | null
  published_at: string | null
  category?: string | null
  featured?: boolean
}

export default function BlogPostCard({ slug, title, excerpt, cover_image_url, published_at, category, featured }: Props) {
  // Covers are 1200x630 (same as social share cards); keep that ratio so nothing gets cropped.
  const media = featured ? 'w-full aspect-[1200/630] sm:w-3/5 sm:self-center' : 'w-full aspect-[1200/630]'
  return (
    <Link
      href={`/blog/${slug}`}
      className={`group flex flex-col overflow-hidden rounded-2xl border border-black/5 bg-white shadow-sm transition-all hover:border-[#d4af37]/30 hover:shadow-md ${featured ? 'sm:flex-row' : ''}`}
    >
      {cover_image_url ? (
        <div className={`relative overflow-hidden ${media}`}>
          <Image
            src={cover_image_url}
            alt={title}
            fill
            sizes={featured ? '(max-width: 640px) 100vw, 680px' : '(max-width: 640px) 100vw, 360px'}
            priority={featured}
            className="object-cover transition-transform duration-300 group-hover:scale-105"
          />
        </div>
      ) : (
        <BlogCover title={title} category={category} seed={slug} className={media} />
      )}
      <div className={`flex flex-1 flex-col p-4 ${featured ? 'sm:justify-center sm:p-8' : ''}`}>
        {featured && <span className="mb-2 text-[11px] font-semibold uppercase tracking-[0.25em] text-gray-400">Latest</span>}
        {category && cover_image_url && (
          <span className="mb-2 inline-block text-xs font-semibold uppercase tracking-widest text-[#d4af37]">{category}</span>
        )}
        <h3 className={`${cover_image_url ? '' : 'sr-only '}mb-2 font-serif font-semibold leading-snug text-[#1a1a1a] ${featured ? 'text-2xl sm:text-3xl' : 'line-clamp-2 text-base'}`}>
          {title}
        </h3>
        <p className={`flex-1 text-sm text-gray-500 ${featured ? 'line-clamp-3 sm:text-base' : 'line-clamp-2'}`}>{excerpt}</p>
        <div className="mt-3 flex items-center justify-between text-xs text-gray-400">
          {featured ? <span className="font-medium text-[#1a1a1a] group-hover:underline">Read the article →</span> : <span />}
          {published_at && (
            <span>
              {new Date(published_at).toLocaleDateString('en-BD', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Dhaka' })}
            </span>
          )}
        </div>
      </div>
    </Link>
  )
}
