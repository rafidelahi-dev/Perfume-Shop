'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import ShareButton from '@/components/ui/ShareButton'
import PerfumePicker from '@/app/fragrances/PerfumePicker'
import { Accords, L, useLang } from '@/lib/lang'
import { formatTaka } from '@/lib/listingUtils'
import { useFinderData } from '@/lib/hooks/useFinderData'
import { MAX_COMPARE as MAX, compareSlugs } from '@/lib/compare'
import { profile, warmth } from '@/lib/compareProfile'
import CompareVisuals, { COLORS } from './CompareVisuals'
import { allNotes, type Deal, type FinderPerfume } from '@/lib/finder'

const MEN: [string, string] = ['Men', 'ছেলে']
const WOMEN: [string, string] = ['Women', 'মেয়ে']
const GENDER: Record<string, [string, string]> = {
  very_masculine: MEN, masculine: MEN, unisex: ['Unisex', 'ইউনিসেক্স'], feminine: WOMEN, very_feminine: WOMEN,
}
const none = <span className="text-gray-500">—</span>

function deal(slug: string, d: Deal | null) {
  return d ? <Link href={`/fragrance/${slug}`} className="underline-offset-2 hover:underline"><strong>{formatTaka(d[0])}</strong> <span className="text-xs text-gray-500">{d[1]} ml</span></Link> : none
}

function season(p: FinderPerfume) {
  const shape = profile(p)
  if (!shape) return none
  const w = warmth(shape)
  if (w < 0.4) return <L en="Hot & humid months" bn="গরম ও বর্ষা" />
  return w > 0.6 ? <L en="Winter" bn="শীত" /> : <L en="All year" bn="সারা বছর" />
}

export default function CompareTable() {
  const bn = useLang() === 'bn'
  const [slugs, setSlugs] = useState<string[] | null>(null)
  const { perfumes, ready, failed, retry } = useFinderData(true)

  // The page itself is static, so the perfumes in the link are read once it is in the browser.
  useEffect(() => {
    setSlugs(compareSlugs(new URLSearchParams(window.location.search).get('p')))
  }, [])
  const change = (next: string[]) => {
    setSlugs(next)
    window.history.replaceState(window.history.state, '', next.length ? `?p=${next.join(',')}` : window.location.pathname)
  }

  if (failed) {
    return (
      <p role="alert">
        <L en="Could not load perfumes." bn="লোড করা গেল না।" />{' '}
        <button type="button" onClick={() => retry()} className="min-h-[44px] underline"><L en="Try again" bn="আবার চেষ্টা করুন" /></button>
      </p>
    )
  }
  if (!ready || !slugs) return <p role="status" className="py-12 text-center text-gray-600"><L en="Loading…" bn="লোড হচ্ছে…" /></p>

  const picked = slugs.map((s) => perfumes.find((p) => p.slug === s)).filter((p): p is FinderPerfume => !!p)
  const seen = new Map<string, number>()
  for (const p of picked) {
    for (const n of new Set(allNotes(p).map((x) => x.toLowerCase()))) seen.set(n, (seen.get(n) ?? 0) + 1)
  }
  const notes = (list: string[]) => list.length === 0 ? none : (
    <ul className="flex flex-wrap gap-1.5">
      {list.map((n) => (
        <li key={n}>
          <Link href={`/fragrances?notes=${encodeURIComponent(n.toLowerCase())}`} title={`Perfumes with ${n}`} className={`block rounded-full px-2.5 py-1 text-xs hover:ring-1 hover:ring-[#d4af37] ${(seen.get(n.toLowerCase()) ?? 0) > 1 ? 'bg-[#d4af37]/30 font-semibold text-[#1a1a1a]' : 'bg-gray-100 text-gray-700'}`}>{n}</Link>
        </li>
      ))}
    </ul>
  )
  const rows: [string, string, (p: FinderPerfume) => React.ReactNode][] = [
    ['Cheapest decant', 'কম দামের ডিক্যান্ট', (p) => deal(p.slug, p.small)],
    ['Cheapest bottle', 'কম দামের বোতল', (p) => deal(p.slug, p.bottle)],
    ['Top notes', 'টপ নোট', (p) => notes(p.top)],
    ['Heart notes', 'হার্ট নোট', (p) => notes(p.heart)],
    ['Base notes', 'বেস নোট', (p) => notes(p.base)],
    ['Character', 'ধরন', (p) => (p.accords.length ? <span className="capitalize"><Accords names={p.accords} /></span> : none)],
    ['Season', 'ঋতু', season],
    ['For', 'কার জন্য', (p) => { const g = GENDER[p.gender ?? '']; return g ? <L en={g[0]} bn={g[1]} /> : none }],
  ]

  return (
    <>
      {picked.length < MAX && (
        <div className="mb-6 max-w-md">
          <PerfumePicker
            title={<L en="Add a perfume" bn="পারফিউম যোগ করুন" />}
            placeholder={bn ? 'নাম লিখুন' : 'Type a name'}
            perfumes={perfumes.filter((p) => !slugs.includes(p.slug))}
            onPick={(p) => p && change([...picked.map((x) => x.slug), p.slug])}
          />
        </div>
      )}
      {picked.length > 1 && (
        <div className="mb-4 flex justify-end">
          <ShareButton title={picked.map((p) => p.name).join(' vs ')} path={`/compare?p=${picked.map((p) => p.slug).join(',')}`} />
        </div>
      )}
      {picked.length > 0 && <CompareVisuals picked={picked} onRemove={(slug) => change(slugs.filter((s) => s !== slug))} />}
      {picked.length > 0 && (
        <div className="overflow-x-auto rounded-2xl border border-black/10 bg-white" tabIndex={0} role="region" aria-label="Comparison">
          <table className="w-full table-fixed border-collapse text-sm" style={{ minWidth: 96 + picked.length * 140 }}>
            <thead>
              <tr>
                <td className="w-24 sm:w-36" />
                {picked.map((p, i) => (
                  <th key={p.slug} scope="col" className="border-t-4 p-3 text-left align-top font-semibold" style={{ borderTopColor: COLORS[i] }}>
                    <Link href={`/fragrance/${p.slug}`} className="hover:text-[#8a6d00]">{p.name}</Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(([en, b, cell]) => (
                <tr key={en} className="border-t border-black/5">
                  <th scope="row" className="p-3 text-left align-top text-xs font-semibold text-gray-600"><L en={en} bn={b} /></th>
                  {picked.map((p) => <td key={p.slug} className="p-3 align-top">{cell(p)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
