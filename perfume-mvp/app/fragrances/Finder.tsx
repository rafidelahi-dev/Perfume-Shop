'use client'

import { useCallback, useDeferredValue, useEffect, useId, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { Search, X } from 'lucide-react'
import DirectoryList, { type DirectoryEntry } from './DirectoryList'
import PerfumePicker, { fieldClass, labelClass, NoHits } from './PerfumePicker'
import { L, useLang } from '@/lib/lang'
import { formatTaka } from '@/lib/listingUtils'
import { useFinderData } from '@/lib/hooks/useFinderData'
import { countUnlabelled, findPerfumes, fromQuery, isFiltering, NO_FILTERS, searchFor, toQuery, type Filters, type Result } from '@/lib/finder'

const POPULAR = ['vanilla', 'oud', 'rose', 'bergamot', 'amber', 'musk', 'sandalwood', 'pineapple', 'coffee', 'tobacco', 'leather', 'coconut']
const PAGE = 24
const MAX_COMPARE = 4
const PLACE = 'finder-place' // how far down and what was ticked, so Back from a perfume page returns to the same spot
type Place = { query: string; shown: number; compare: string[] }
function savedPlace(): Place | null {
  try {
    return JSON.parse(sessionStorage.getItem(PLACE) ?? 'null')
  } catch {
    return null
  }
}

function NoteInput({ title, placeholder, picked, options, onAdd, onRemove, avoid }: {
  title: React.ReactNode
  placeholder: string
  picked: string[]
  options: string[]
  avoid?: boolean
  onAdd: (n: string) => void
  onRemove: (n: string) => void
}) {
  const id = useId()
  const [text, setText] = useState('')
  const typed = text.trim().toLowerCase()
  const hits = typed
    ? options
        .filter((o) => o.includes(typed) && !picked.includes(o))
        .sort((a, b) => Number(b.startsWith(typed)) - Number(a.startsWith(typed)))
        .slice(0, 8)
    : []
  const add = (n: string) => {
    onAdd(n)
    setText('')
  }
  return (
    <div className="relative">
      <label htmlFor={id} className={labelClass}>{title}</label>
      <input
        id={id}
        value={text}
        placeholder={placeholder}
        autoComplete="off"
        className={fieldClass}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && hits[0]) { e.preventDefault(); add(hits[0]) }
          if (e.key === 'Escape') setText('')
        }}
      />
      {typed && !hits.length && !picked.includes(typed) && <NoHits loading={!options.length} />}
      {hits.length > 0 && (
        <ul className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-xl border border-black/10 bg-white py-1 shadow-lg">
          {hits.map((n) => (
            <li key={n}>
              <button type="button" onClick={() => add(n)} className="min-h-[44px] w-full px-3 text-left text-sm capitalize hover:bg-[#fffaf0]">{n}</button>
            </li>
          ))}
        </ul>
      )}
      {picked.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2">
          {picked.map((n) => (
            <li key={n}>
              <button
                type="button"
                onClick={() => onRemove(n)}
                aria-label={`Remove ${n}`}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3 text-sm capitalize ${avoid ? 'bg-red-50 text-red-800 line-through' : 'bg-[#1a1a1a] text-white'}`}
              >
                {n}
                <X className="h-3.5 w-3.5" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Card({ r, wanted, liking, chosen, full, onCompare }: {
  r: Result
  wanted: number
  liking: boolean
  chosen: boolean
  full: boolean
  onCompare: () => void
}) {
  const { p, deal } = r
  return (
    <li className="flex flex-col overflow-hidden rounded-2xl border border-black/10 bg-white transition hover:border-[#d4af37]/60 hover:shadow-md">
      <Link href={`/fragrance/${p.slug}`} prefetch={false} className="flex flex-1 flex-col">
        <span className="relative grid aspect-square place-items-center bg-white p-3">
          {p.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.image} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-contain p-3" />
          )}
          {p.onSite && (
            <span className="absolute left-2 top-2 rounded-full bg-[#d4af37] px-2 py-0.5 text-xs font-semibold text-[#1a1a1a]">
              <L en="Sold here" bn="এখানে আছে" />
            </span>
          )}
        </span>
        <span className="flex flex-1 flex-col gap-0.5 border-t border-black/5 p-3">
          <span className="text-xs text-gray-500">{p.brand}</span>
          <span className="text-sm font-semibold leading-snug text-[#1a1a1a]">{p.name}</span>
          <span className="mt-auto pt-1 text-sm text-[#1a1a1a]">
            {deal ? (
              <><strong>{formatTaka(deal[0])}</strong> <span className="text-xs text-gray-500">{deal[1]} ml</span></>
            ) : (
              <span className="text-xs text-gray-500">
                {p.inStock ? <L en="In stock, size not stated" bn="স্টকে আছে, সাইজ লেখা নেই" /> : <L en="Not in stock anywhere we check" bn="আমাদের দেখা কোনো দোকানে স্টকে নেই" />}
              </span>
            )}
          </span>
          {wanted > 1 && (
            <span className="text-xs text-gray-600">
              <L en={`${r.matched.length} of ${wanted} notes: ${r.matched.join(', ')}`} bn={`${wanted}টির মধ্যে ${r.matched.length}টি নোট: ${r.matched.join(', ')}`} />
            </span>
          )}
          {liking && (
            <span className="text-xs text-gray-600">
              <L en={`${Math.round(r.score * 100)}% alike on paper`} bn={`নোটে ${Math.round(r.score * 100)}% মিল`} />
              {r.saving !== null && r.saving > 0.05 && (
                <span className="block font-semibold text-green-700">
                  <L en={`${Math.round(r.saving * 100)}% cheaper per ml`} bn={`প্রতি মিলিতে ${Math.round(r.saving * 100)}% কম`} />
                </span>
              )}
            </span>
          )}
        </span>
      </Link>
      <label className={`flex min-h-[44px] items-center gap-2 border-t border-black/5 px-3 text-sm ${full && !chosen ? 'text-gray-400' : 'cursor-pointer text-gray-700'}`}>
        <input type="checkbox" checked={chosen} disabled={full && !chosen} onChange={onCompare} className="h-4 w-4 accent-[#1a1a1a]" />
        <L en="Compare" bn="তুলনা করুন" />
        <span className="sr-only"> {p.brand} {p.name}</span>
      </label>
    </li>
  )
}

export default function Finder({ entries }: { entries: DirectoryEntry[] }) {
  const bn = useLang() === 'bn'
  const [f, setF] = useState<Filters>(NO_FILTERS)
  const [near, setNear] = useState(false) // the notes file loads only for people who use the finder
  const [shown, setShown] = useState(PAGE)
  const [compare, setCompare] = useState<string[]>([])
  const deferred = useDeferredValue(f) // typing stays smooth while 1,000+ rows filter
  const filtering = isFiltering(deferred)
  const { perfumes, weights, ready, failed, retry } = useFinderData(near || isFiltering(f))

  // The page itself is static, so the filters in a shared link are read once it is in the browser.
  useEffect(() => {
    const read = () => setF(fromQuery(window.location.search))
    read()
    const place = savedPlace()
    if (place && place.query === window.location.search) {
      setShown(place.shown)
      setCompare(place.compare)
    }
    window.addEventListener('popstate', read)
    return () => window.removeEventListener('popstate', read)
  }, [])

  const resultsRef = useRef<HTMLDivElement>(null)
  const leaving = () => {
    try {
      sessionStorage.setItem(PLACE, JSON.stringify({ query: window.location.search, shown, compare } satisfies Place))
    } catch {
      // storage blocked: Back starts from the top of the results
    }
  }

  const set = useCallback((change: Partial<Filters>) => {
    const next = { ...f, ...change }
    const query = toQuery(next)
    setShown(PAGE)
    setF(next)
    window.history.replaceState(window.history.state, '', query ? `?${query}` : window.location.pathname)
  }, [f])

  const results = useMemo(
    () => (filtering && ready ? findPerfumes(perfumes, deferred, weights) : []),
    [filtering, ready, perfumes, deferred, weights]
  )
  const named = useMemo(() => {
    if (!deferred.q.trim()) return entries
    const fits = searchFor(deferred.q)
    return entries.filter((e) => fits(`${e.brand} ${e.name}`))
  }, [entries, deferred.q])
  const unlabelled = useMemo(() => (filtering && ready ? countUnlabelled(perfumes, deferred, weights) : 0), [filtering, ready, perfumes, deferred, weights])
  const found = filtering ? results.length : named.length
  // Most used first, so typing "va" offers vanilla before anything rare.
  const noteOptions = useMemo(() => [...weights].sort((a, b) => a[1] - b[1]).map(([n]) => n), [weights])
  const base = f.like ? perfumes.find((p) => p.slug === f.like) : undefined
  const exact = results.filter((r) => r.matched.length === deferred.notes.length).length

  const toggle = (slug: string) => setCompare((c) => (c.includes(slug) ? c.filter((s) => s !== slug) : [...c, slug]))
  const without = (list: string[], n: string) => list.filter((x) => x !== n)
  const want = (n: string) => set({ notes: [...without(f.notes, n), n].slice(0, 8), no: without(f.no, n) })
  const avoid = (n: string) => set({ no: [...without(f.no, n), n].slice(0, 8), notes: without(f.notes, n) })
  const t = (en: string, b: string) => (bn ? b : en)
  const unlabelledNote = unlabelled > 0 && (
    <span className="mt-1 block text-sm text-gray-600">
      <L
        en={`${unlabelled} more may fit, but we don't know ${deferred.gender && deferred.season ? 'who they are for or their season' : deferred.gender ? 'who they are for' : 'their season'}.`}
        bn={`আরও ${unlabelled.toLocaleString('bn-BD')}টি মিলতে পারে, কিন্তু ${deferred.gender && deferred.season ? 'কার জন্য বা কোন ঋতুর' : deferred.gender ? 'কার জন্য' : 'কোন ঋতুর'} তা জানা নেই।`}
      />
    </span>
  )

  return (
    <>
      <section
        aria-label={t('Perfume finder', 'পারফিউম খুঁজুন')}
        onPointerEnter={() => setNear(true)}
        onFocus={() => setNear(true)}
        className="mb-10 rounded-2xl border border-black/10 bg-white p-4 sm:p-6"
      >
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-black/30" aria-hidden />
          <input
            type="search"
            value={f.q}
            onChange={(e) => set({ q: e.target.value })}
            placeholder={t('Search fragrance or brand…', 'পারফিউম বা ব্র্যান্ড খুঁজুন…')}
            aria-label={t('Search fragrances', 'পারফিউম খুঁজুন')}
            className={`${fieldClass} !pl-12`}
          />
        </div>

        <div className="mt-5 grid gap-5 md:grid-cols-2">
          <NoteInput
            title={<L en="Notes I like" bn="যে নোট পছন্দ" />}
            placeholder={t('Type a note, e.g. saffron', 'নোট লিখুন, যেমন saffron')}
            picked={f.notes}
            options={noteOptions}
            onAdd={want}
            onRemove={(n) => set({ notes: without(f.notes, n) })}
          />
          <NoteInput
            avoid
            title={<L en="Notes I don't want" bn="যে নোট চাই না" />}
            placeholder={t('e.g. patchouli', 'যেমন patchouli')}
            picked={f.no}
            options={noteOptions}
            onAdd={avoid}
            onRemove={(n) => set({ no: without(f.no, n) })}
          />
        </div>
        <ul className="mt-3 flex flex-wrap gap-2" aria-label={t('Popular notes', 'জনপ্রিয় নোট')}>
          {POPULAR.filter((n) => !f.notes.includes(n)).map((n) => (
            <li key={n}>
              <button type="button" onClick={() => want(n)} className="min-h-[36px] rounded-full border border-black/10 px-3 text-sm capitalize text-gray-700 hover:border-[#d4af37]">
                + {n}
              </button>
            </li>
          ))}
        </ul>

        <div className="mt-5 grid grid-cols-2 gap-4 lg:grid-cols-5">
          <div>
            <label htmlFor="fd-season" className={labelClass}><L en="Season" bn="ঋতু" /></label>
            <select id="fd-season" value={f.season} onChange={(e) => set({ season: e.target.value as Filters['season'] })} className={fieldClass}>
              <option value="">{t('Any', 'যেকোনো')}</option>
              <option value="summer">{t('Hot & humid months', 'গরম ও বর্ষা')}</option>
              <option value="winter">{t('Winter', 'শীত')}</option>
            </select>
          </div>
          <div>
            <label htmlFor="fd-gender" className={labelClass}><L en="For" bn="কার জন্য" /></label>
            <select id="fd-gender" value={f.gender} onChange={(e) => set({ gender: e.target.value as Filters['gender'] })} className={fieldClass}>
              <option value="">{t('Anyone', 'সবাই')}</option>
              <option value="men">{t('Men', 'ছেলে')}</option>
              <option value="women">{t('Women', 'মেয়ে')}</option>
              <option value="unisex">{t('Unisex only', 'শুধু ইউনিসেক্স')}</option>
            </select>
          </div>
          <div>
            <label htmlFor="fd-size" className={labelClass}><L en="Size" bn="সাইজ" /></label>
            <select id="fd-size" value={f.size} onChange={(e) => set({ size: e.target.value as Filters['size'] })} className={fieldClass}>
              <option value="any">{t('Any size', 'যেকোনো')}</option>
              <option value="small">{t('Decant (under 50 ml)', 'ডিক্যান্ট (৫০ মিলির কম)')}</option>
              <option value="bottle">{t('Bottle (50 ml up)', 'বোতল (৫০ মিলি+)')}</option>
            </select>
          </div>
          <div>
            <label htmlFor="fd-max" className={labelClass}><L en="Budget up to (৳)" bn="বাজেট সর্বোচ্চ (৳)" /></label>
            <input
              id="fd-max"
              type="number"
              inputMode="numeric"
              min={0}
              step={100}
              value={f.max ?? ''}
              placeholder={t('e.g. 3000', 'যেমন 3000')}
              onChange={(e) => set({ max: Number(e.target.value) > 0 ? Number(e.target.value) : null })}
              className={fieldClass}
            />
          </div>
          <div className="col-span-2 lg:col-span-1">
            <label htmlFor="fd-sort" className={labelClass}><L en="Show first" bn="আগে দেখাও" /></label>
            <select id="fd-sort" value={f.sort} onChange={(e) => set({ sort: e.target.value as Filters['sort'] })} className={fieldClass}>
              <option value="match">{t('Best match', 'সবচেয়ে মিল')}</option>
              <option value="price">{t('Lowest price', 'সবচেয়ে কম দাম')}</option>
            </select>
          </div>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <PerfumePicker
            title={<L en="Smells like" bn="যেটার মতো ঘ্রাণ" />}
            placeholder={t('A perfume you already love', 'যে পারফিউম আপনার পছন্দ')}
            perfumes={perfumes}
            picked={base}
            onPick={(p) => set({ like: p?.slug ?? '', cheaper: p ? f.cheaper : false })}
          />
          <div className="flex flex-wrap items-end gap-x-6">
            <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-sm text-gray-700">
              <input type="checkbox" checked={f.stock} onChange={(e) => set({ stock: e.target.checked })} className="h-4 w-4 accent-[#1a1a1a]" />
              <L en="In stock now" bn="এখন স্টকে আছে" />
            </label>
            {f.like && (
              <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-sm text-gray-700">
                <input type="checkbox" checked={f.cheaper} onChange={(e) => set({ cheaper: e.target.checked })} className="h-4 w-4 accent-[#1a1a1a]" />
                <L en="Only cheaper ones" bn="শুধু কম দামের" />
              </label>
            )}
            {(isFiltering(f) || f.q) && (
              <button type="button" onClick={() => set(NO_FILTERS)} className="min-h-[44px] text-sm font-medium text-[#8a6d00] underline">
                <L en="Clear all" bn="সব মুছুন" />
              </button>
            )}
          </div>
        </div>
        {/* Results start below this form, off screen on most phones: without this, a tap seems to do nothing. */}
        {(filtering || deferred.q.trim()) && !failed && (
          <button
            type="button"
            onClick={() => resultsRef.current?.scrollIntoView()}
            className={`sticky z-30 mx-auto mt-5 flex min-h-[48px] w-full items-center justify-center rounded-full bg-[#1a1a1a] px-6 text-sm font-semibold text-white shadow-lg sm:w-auto ${compare.length ? 'bottom-24' : 'bottom-3'}`}
          >
            {filtering && !ready ? (
              <L en="Finding perfumes…" bn="খোঁজা হচ্ছে…" />
            ) : found ? (
              <L en={`See ${found} ${found === 1 ? 'perfume' : 'perfumes'}`} bn={`${found.toLocaleString('bn-BD')}টি পারফিউম দেখুন`} />
            ) : (
              <L en="No perfume fits" bn="কিছু মেলেনি" />
            )}
          </button>
        )}
      </section>

      <div ref={resultsRef} className="scroll-mt-28" onClickCapture={leaving}>
      {failed && (
        <p className="py-12 text-center text-gray-600" role="alert">
          <L en="Could not load the finder." bn="লোড করা গেল না।" />{' '}
          <button type="button" onClick={() => retry()} className="min-h-[44px] font-medium underline"><L en="Try again" bn="আবার চেষ্টা করুন" /></button>
        </p>
      )}
      {!filtering ? (
        <DirectoryList entries={named} term={deferred.q} />
      ) : failed ? null : !ready ? (
        <p className="py-12 text-center text-gray-600" role="status"><L en="Finding perfumes…" bn="খোঁজা হচ্ছে…" /></p>
      ) : results.length === 0 ? (
        <div className="py-12 text-center">
          {f.like && !base ? (
            <p className="font-serif text-2xl text-[#1a1a1a]"><L en="The perfume in this link is no longer listed" bn="এই লিংকের পারফিউমটি আর তালিকায় নেই" /></p>
          ) : (
            <p className="font-serif text-2xl text-[#1a1a1a]"><L en="Nothing fits all of that" bn="সব শর্ত মেলে এমন কিছু নেই" /></p>
          )}
          <p className="mt-2 text-gray-600"><L en="Change the search, raise the budget or remove one filter." bn="অন্য নাম লিখুন, বাজেট একটু বাড়ান বা একটা ফিল্টার সরান।" /></p>
          {unlabelledNote}
        </div>
      ) : (
        <>
          <p className="mb-4 text-sm text-gray-600" aria-live="polite">
            <L en={`${results.length} ${results.length === 1 ? 'perfume' : 'perfumes'}`} bn={`${results.length.toLocaleString('bn-BD')}টি পারফিউম`} />
            {deferred.notes.length > 1 && (
              <>, <L en={exact ? `${exact} with every note you picked` : 'none with every note, closest first'} bn={exact ? `${exact.toLocaleString('bn-BD')}টিতে সব নোট আছে` : 'সব নোট একসাথে নেই, কাছাকাছিগুলো আগে'} /></>
            )}
            {unlabelledNote}
          </p>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-6">
            {results.slice(0, shown).map((r) => (
              <Card
                key={r.p.slug}
                r={r}
                wanted={deferred.notes.length}
                liking={!!deferred.like}
                chosen={compare.includes(r.p.slug)}
                full={compare.length >= MAX_COMPARE}
                onCompare={() => toggle(r.p.slug)}
              />
            ))}
          </ul>
          {results.length > shown && (
            <button type="button" onClick={() => setShown(shown + PAGE)} className="mx-auto mt-8 block min-h-[44px] rounded-full border border-black/15 bg-white px-6 text-sm font-medium hover:border-[#d4af37]">
              <L en="Show more" bn="আরও দেখুন" />
            </button>
          )}
        </>
      )}
      </div>

      {compare.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-black/10 bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
            <button type="button" onClick={() => setCompare([])} className="min-h-[44px] px-2 text-sm text-gray-600 underline"><L en="Clear" bn="মুছুন" /></button>
            <Link
              onClick={leaving}
              // One pick next to the perfume being searched from is already a comparison.
              href={`/compare?p=${(compare.length === 1 && f.like ? [f.like, ...compare] : compare).join(',')}`}
              className="inline-flex min-h-[44px] items-center rounded-full bg-[#1a1a1a] px-6 text-sm font-semibold text-white"
            >
              <L en={`Compare side by side (${compare.length})`} bn={`পাশাপাশি দেখুন (${compare.length.toLocaleString('bn-BD')})`} />
            </Link>
          </div>
        </div>
      )}
    </>
  )
}
