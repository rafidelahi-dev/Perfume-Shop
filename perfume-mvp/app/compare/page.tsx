import type { Metadata } from 'next'
import Header from '@/components/Header'
import Footer from '@/components/Footer'
import { L } from '@/lib/lang'
import CompareTable from './CompareTable'

export const metadata: Metadata = {
  title: 'Compare Perfumes Side by Side: Notes & BD Prices',
  description:
    'Put up to four perfumes side by side: notes, character, season, and the cheapest decant and bottle price in Bangladesh.',
  alternates: { canonical: 'https://www.cloudperfumebd.com/compare' },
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
            <L en="Up to four side by side. Notes they share are highlighted." bn="একসাথে চারটি পর্যন্ত। যে নোটগুলো মিলে যায় সেগুলো হাইলাইট করা।" />
          </p>
          <CompareTable />
        </div>
      </main>
      <Footer />
    </>
  )
}
