import type { Metadata } from 'next'
import Link from 'next/link'
import Header from '@/components/Header'
import Footer from '@/components/Footer'
import Finder from './Finder'
import { type DirectoryEntry } from './DirectoryList'
import { createPublicSupabase } from '@/lib/queries/perfumes'
import { fetchAllRows } from '@/lib/fetchAllRows'

export const revalidate = 600

export const metadata: Metadata = {
  title: 'Perfume Finder: Notes, Budget & Season in Bangladesh',
  description:
    'Find a perfume by its notes, your budget, the season and what is in stock in Bangladesh. Get cheaper alternatives and compare them side by side.',
  alternates: { canonical: 'https://www.cloudperfumebd.com/fragrances' },
}

async function fetchDirectoryEntries(): Promise<DirectoryEntry[]> {
  const supabase = createPublicSupabase()
  try {
    const rows = await fetchAllRows((from, to) =>
      supabase
        .from('perfumes')
        .select('slug, name, brand, images')
        .order('brand', { ascending: true })
        .order('name', { ascending: true })
        .order('slug', { ascending: true })
        .range(from, to)
    )
    return rows.map(({ images, ...rest }) => ({ ...rest, image: images?.[0] ?? null }))
  } catch (e) {
    console.error('[FragranceDirectory] fetch failed:', e instanceof Error ? e.message : e)
    return []
  }
}

export default async function FragranceDirectoryPage() {
  const entries = await fetchDirectoryEntries()

  const brandCount = new Set(entries.map((e) => e.brand)).size

  return (
    <>
      <Header />
      <main className="min-h-screen bg-[#fdfbf7] pt-28 pb-20 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="mb-12">
            <p className="text-xs uppercase tracking-widest text-[#d4af37] font-semibold mb-2">
              Finder
            </p>
            <h1 className="text-4xl font-serif font-bold text-[#1a1a1a] mb-3">
              Find your perfume
            </h1>
            <p className="text-gray-500 max-w-2xl">
              Pick notes you like, a budget and a season, or name a perfume you love and find a cheaper one like it.
              {' '}{entries.length} fragrances from {brandCount} brands.
            </p>
            <Link href="/scent-match" className="mt-4 inline-flex min-h-[44px] items-center rounded-full border border-[#d4af37] px-5 text-sm font-medium text-[#7a5c0c] transition hover:bg-[#fbf3dc]">
              Not sure what to search? Try Scent Match
            </Link>
          </div>

          <Finder entries={entries} />
        </div>
      </main>
      <Footer />
    </>
  )
}
