import type { Metadata } from 'next'
import Header from '@/components/Header'
import Footer from '@/components/Footer'
import { L, LangToggle } from '@/lib/lang'
import { tasteFromQuery, tasteToQuery } from '@/lib/taste'
import ScentMatch from './ScentMatch'

const SITE = 'https://www.cloudperfumebd.com'
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

/** A shared link carries the picks, so its preview shows that person's style instead of the generic card. */
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const sp = await searchParams
  const one = (k: string) => (typeof sp[k] === 'string' ? (sp[k] as string) : '')
  const query = tasteToQuery(tasteFromQuery(`love=${encodeURIComponent(one('love'))}&hate=${encodeURIComponent(one('hate'))}`))
  const shared = query.includes('love=')
  const title = shared ? 'My scent style: find perfumes you will love' : 'Scent Match: Find Perfumes You Will Love in Bangladesh'
  const description = shared
    ? 'See the perfumes a friend loves and find your own matches, with the cheapest prices in Bangladesh.'
    : 'Pick a few perfumes you love and get matches that fit your taste, with the cheapest decant and bottle prices in Bangladesh.'
  return {
    title,
    description,
    alternates: { canonical: `${SITE}/scent-match` },
    // Shared links are for people, not for the search index.
    robots: shared ? { index: false, follow: true } : undefined,
    openGraph: { title, description, type: 'website', ...(shared && { images: [{ url: `${SITE}/scent-match/card?${query}`, width: 1200, height: 630 }] }) },
    twitter: { card: 'summary_large_image', title, description },
  }
}

export default function ScentMatchPage() {
  return (
    <>
      <Header />
      <main className="min-h-screen bg-[#fdfbf7] px-4 pb-24 pt-28 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="mb-10">
            <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-[#d4af37]">Scent Match</p>
            <h1 className="mb-3 font-serif text-4xl font-bold text-[#1a1a1a]">
              <L en="Find perfumes you will love" bn="আপনার পছন্দের পারফিউম খুঁজুন" />
            </h1>
            <p className="mb-4 max-w-2xl text-gray-600">
              <L
                en="Tell us what you already love. We compare notes and style across every perfume sold in Bangladesh and show the closest ones, with today's cheapest price."
                bn="আপনার প্রিয় পারফিউমগুলো বলুন। বাংলাদেশে বিক্রি হওয়া সব পারফিউমের নোট আর ধরন মিলিয়ে সবচেয়ে কাছেরগুলো দেখাব, সঙ্গে আজকের সবচেয়ে কম দাম।"
              />
            </p>
            <LangToggle />
          </div>
          <ScentMatch />
        </div>
      </main>
      <Footer />
    </>
  )
}
