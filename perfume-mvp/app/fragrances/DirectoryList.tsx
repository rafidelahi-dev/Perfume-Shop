'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { L } from '@/lib/lang'

export type DirectoryEntry = { slug: string; name: string; brand: string; image: string | null }

/** Loads the page as soon as a finger or mouse touches it. Preloading all ~1,000 while scrolling would burn mobile data. */
function EntryLink({ slug, children }: { slug: string; children: React.ReactNode }) {
  const [near, setNear] = useState(false)
  return (
    <Link
      href={`/fragrance/${slug}`}
      prefetch={near ? null : false}
      onPointerEnter={() => setNear(true)}
      onFocus={() => setNear(true)}
      className="group flex items-center gap-3 text-sm text-gray-600 hover:text-[#d4af37] transition-colors"
    >
      {children}
    </Link>
  )
}

/** `entries` already fit the search; `term` is only shown. */
export default function DirectoryList({ entries, term }: { entries: DirectoryEntry[]; term: string }) {
  const { brands, byBrand, count } = useMemo(() => {
    const map = new Map<string, DirectoryEntry[]>()
    for (const e of entries) {
      const list = map.get(e.brand) ?? []
      list.push(e)
      map.set(e.brand, list)
    }
    return {
      byBrand: map,
      brands: [...map.keys()].sort((a, b) => a.localeCompare(b)),
      count: entries.length,
    }
  }, [entries])

  return (
    <>
      {term.trim() && (
        <p className="mb-6 text-sm text-gray-500" aria-live="polite">
          <L en={`${count} ${count === 1 ? 'result' : 'results'} for “${term.trim()}”`} bn={`“${term.trim()}”: ${count.toLocaleString('bn-BD')}টি ফলাফল`} />
        </p>
      )}

      {count === 0 ? (
        <div className="py-12 text-center">
          <p className="font-serif text-2xl text-[#1a1a1a]"><L en="No fragrance found" bn="কোনো পারফিউম পাওয়া যায়নি" /></p>
          <p className="mt-2 text-gray-500"><L en="Check the spelling, or try just the brand name." bn="বানান দেখুন, বা শুধু ব্র্যান্ডের নাম লিখুন।" /></p>
        </div>
      ) : (
        <div className="space-y-10">
          {brands.map((brand) => (
            <section key={brand} className="[content-visibility:auto] [contain-intrinsic-size:auto_160px]">
              <h2 className="text-xl font-serif font-semibold text-[#1a1a1a] mb-4 border-b border-black/5 pb-2">
                {brand}
              </h2>
              <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-6 gap-y-3">
                {byBrand.get(brand)!.map((entry) => (
                  <li key={entry.slug}>
                    <EntryLink slug={entry.slug}>
                      <span className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-white ring-1 ring-black/5">
                        {entry.image && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={entry.image}
                            alt=""
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-contain p-0.5 transition-transform group-hover:scale-105"
                          />
                        )}
                      </span>
                      <span className="leading-snug">{entry.name}</span>
                    </EntryLink>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  )
}
