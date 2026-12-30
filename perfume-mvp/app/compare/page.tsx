import type { Metadata } from 'next'
import Header from '@/components/Header'
import Footer from '@/components/Footer'
import { L } from '@/lib/lang'
import { compareSlugs } from '@/lib/compare'
import { createPublicSupabase } from '@/lib/queries/perfumes'
import CompareTable from './CompareTable'

const SITE = 'https://www.cloudperfumebd.com'
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

/** A shared link names its perfumes, so its preview shows those bottles instead of the generic card. */
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const slugs = compareSlugs((await searchParams).p)
  const { data } = slugs.length > 1
    ? await createPublicSupabase().from('perfumes').select('slug, name').in('slug', slugs).eq('is_hidden', false)
    : { data: [] }
  const names = slugs.map((s) => data?.find((r) => r.slug === s)?.name).filter(Boolean)
  const shared = names.length > 1
  const title = shared ? `${names.join(' vs ')}: which one?` : 'Compare Perfumes Side by Side: Notes & BD Prices'
  const description = 'Put up to four perfumes side by side: notes, character, season, and the cheapest decant and bottle price in Bangladesh.'
  // Facebook and Messenger follow the canonical address for the preview, so a shared link must name itself.
  const url = shared ? `${SITE}/compare?p=${slugs.join(',')}` : `${SITE}/compare`
  return {
    title,
    description,
    alternates: { canonical: url },
    // Shared links are for people, not for the search index.
    robots: shared ? { index: false, follow: true } : undefined,
    ...(shared && {
      openGraph: { title, description, url, type: 'website', images: [{ url: `${SITE}/compare/card?p=${slugs.join(',')}`, width: 1200, height: 630 }] },
      twitter: { card: 'summary_large_image', title, description },
    }),
  }
}

export default function ComparePage() {
  return (
    <>
      <Header />
      <main className="min-h-screen bg-[#fdfbf7] px-4 pb-20 pt-28 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl">
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-[#d4af37]">Compare</p>
          <h1 className="mb-2 font-serif text-3xl font-bold text-[#1a1a1a] sm:text-4xl">
            <L en="Compare perfumes" bn="পারফিউম তুলনা" />
          </h1>
          <p className="mb-8 max-w-2xl text-gray-600">
            <L en="Up to four side by side: scent shape, weather, price per ml and shared notes. Tap anything to dig deeper." bn="একসাথে চারটি পর্যন্ত: ঘ্রাণের আকৃতি, আবহাওয়া, দাম আর মিল। যেকোনো কিছুতে ট্যাপ করুন।" />
          </p>
          <CompareTable />
        </div>
      </main>
      <Footer />
    </>
  )
}
