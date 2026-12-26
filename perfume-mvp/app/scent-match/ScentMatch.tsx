'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowDown, Share2, X } from 'lucide-react'
import { toast } from 'sonner'
import PerfumePicker, { fieldClass, labelClass } from '@/app/fragrances/PerfumePicker'
import { Accords, L, useLang } from '@/lib/lang'
import { track } from '@/lib/analytics'
import { formatTaka } from '@/lib/listingUtils'
import { useFinderData } from '@/lib/hooks/useFinderData'
import type { FinderPerfume } from '@/lib/finder'
import {
  addTo, bandLabel, bestMatches, knownPerfumes, MAX_HATE, MAX_LOVE, NO_WANTS, removeFrom,
  starters, styleOf, tasteFromQuery, tasteToQuery, whyLines, type Pick as Match, type Taste, type Wants,
} from '@/lib/taste'
import { saveTaste, useSavedTaste } from '@/lib/tasteStore'

const BUDGETS = [1000, 2000, 3000, 5000, 10000]
const SEASON_LINE = {
  summer: { en: "Leans fresh: it suits Bangladesh's hot, humid months.", bn: 'ঘ্রাণের ঝোঁক সতেজের দিকে, তাই বাংলাদেশের গরম আর আর্দ্র মাসে মানায়।' },
  winter: { en: 'Leans warm: it shines in the cooler months and in the evening.', bn: 'ঘ্রাণের ঝোঁক উষ্ণের দিকে, তাই শীতকাল আর সন্ধ্যায় ভালো মানায়।' },
  both: { en: 'A balanced taste that can work in any season.', bn: 'ভারসাম্যপূর্ণ পছন্দ, যা সব মৌসুমেই চলতে পারে।' },
}

function Thumb({ p }: { p: FinderPerfume }) {
  return (
    <span className="relative grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-lg bg-white ring-1 ring-black/5">
      {p.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={p.image} alt="" loading="lazy" decoding="async" className="h-full w-full object-contain p-0.5" />
      )}
    </span>
  )
}

function Chip({ p, tone, onRemove }: { p: FinderPerfume; tone: 'love' | 'hate'; onRemove: () => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${p.brand} ${p.name}`}
        className={`inline-flex min-h-[44px] max-w-full items-center gap-2 rounded-full border py-1 pl-1.5 pr-3 text-sm ${
          tone === 'love' ? 'border-[#d4af37] bg-[#fbf3dc] text-[#1a1a1a]' : 'border-red-200 bg-red-50 text-red-900'
        }`}
      >
        <Thumb p={p} />
        <span className="truncate">{p.name}</span>
        <X className="h-4 w-4 shrink-0" aria-hidden />
      </button>
    </li>
  )
}

function MatchCard({ m }: { m: Match }) {
  const bn = useLang() === 'bn'
  const { p, fit, deal } = m
  return (
    <li className="flex flex-col overflow-hidden rounded-2xl border border-black/10 bg-white transition hover:border-[#d4af37]/60 hover:shadow-md">
      <Link href={`/fragrance/${p.slug}`} prefetch={false} className="flex flex-1 flex-col">
        <span className="relative grid aspect-square place-items-center bg-white p-3">
          {p.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.image} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-contain p-3" />
          )}
          <span className="absolute left-2 top-2 rounded-full bg-[#1a1a1a] px-2.5 py-1 text-xs font-semibold text-[#f8f7f3]">{fit.pct}%</span>
          {p.onSite && (
            <span className="absolute right-2 top-2 rounded-full bg-[#d4af37] px-2 py-0.5 text-xs font-semibold text-[#1a1a1a]">
              <L en="Sold here" bn="এখানে আছে" />
            </span>
          )}
        </span>
        <span className="flex flex-1 flex-col gap-1 border-t border-black/5 p-3">
          <span className="text-xs text-gray-500">{p.brand}</span>
          <span className="text-sm font-semibold leading-snug text-[#1a1a1a]">{p.name}</span>
          <span className="text-xs font-medium text-[#7a5c0c]">{bandLabel(fit.band, bn)}</span>
          <span className="space-y-0.5 text-xs leading-snug text-gray-600">
            {whyLines(fit, bn).map((line) => <span key={line} className="block">{line}</span>)}
          </span>
          <span className="mt-auto pt-1 text-sm text-[#1a1a1a]">
            {deal ? (
              <><strong>{formatTaka(deal[0])}</strong> <span className="text-xs text-gray-500">{deal[1]} ml</span></>
            ) : (
              <span className="text-xs text-gray-500">
                {p.inStock ? <L en="In stock, size not stated" bn="স্টকে আছে, সাইজ লেখা নেই" /> : <L en="Not in stock anywhere we check" bn="আমাদের দেখা কোনো দোকানে স্টকে নেই" />}
              </span>
            )}
          </span>
        </span>
      </Link>
    </li>
  )
}

export default function ScentMatch() {
  const bn = useLang() === 'bn'
  const t = (en: string, b: string) => (bn ? b : en)
  const saved = useSavedTaste()
  const [linked, setLinked] = useState<Taste | null>(null) // picks that came in a shared link
  const [wants, setWants] = useState<Wants>({ ...NO_WANTS, stock: true }) // people want something they can buy; they can untick it
  const { perfumes, weights, ready, failed, retry } = useFinderData(true)
  const taste = linked ?? saved
  const seen = useRef(false)
  const [atMatches, setAtMatches] = useState(false)

  useEffect(() => {
    const fromLink = tasteFromQuery(window.location.search)
    if (fromLink.love.length || fromLink.hate.length) setLinked(fromLink)
  }, [])

  const update = (next: Taste) => {
    setLinked(next)
    saveTaste(next)
    const q = tasteToQuery(next)
    window.history.replaceState(window.history.state, '', q ? `?${q}` : window.location.pathname)
  }
  const pick = (side: 'love' | 'hate', p: FinderPerfume) => {
    track('taste_pick', { kind: side, slug: p.slug })
    update(addTo(taste, side, p.slug))
  }

  const loved = useMemo(() => knownPerfumes(perfumes, taste.love), [perfumes, taste.love])
  const hated = useMemo(() => knownPerfumes(perfumes, taste.hate), [perfumes, taste.hate])
  const chosen = useMemo(() => new Set([...taste.love, ...taste.hate]), [taste])
  const free = useMemo(() => perfumes.filter((p) => !chosen.has(p.slug)), [perfumes, chosen])
  const start = useMemo(() => starters(perfumes), [perfumes])
  const matches = useMemo(() => bestMatches(perfumes, taste, weights, wants), [perfumes, taste, weights, wants])
  const style = useMemo(() => styleOf(loved), [loved])

  useEffect(() => {
    if (!seen.current && ready && loved.length) { seen.current = true; track('scent_match_view', { loved: loved.length, shown: matches.length }) }
  }, [ready, loved.length, matches.length])

  const hasLove = taste.love.length > 0
  useEffect(() => {
    const el = document.getElementById('matches')
    if (!el || !hasLove) return
    const io = new IntersectionObserver(([e]) => setAtMatches(e.isIntersecting), { threshold: 0.1 })
    io.observe(el)
    return () => io.disconnect()
  }, [hasLove, ready])

  if (failed) {
    return (
      <p role="alert">
        <L en="Could not load perfumes." bn="লোড করা গেল না।" />{' '}
        <button type="button" onClick={() => retry()} className="min-h-[44px] underline"><L en="Try again" bn="আবার চেষ্টা করুন" /></button>
      </p>
    )
  }
  if (!ready) return <p role="status" className="py-12 text-center text-gray-600"><L en="Loading…" bn="লোড হচ্ছে…" /></p>

  const share = async () => {
    const url = `${window.location.origin}/scent-match?${tasteToQuery(taste)}`
    track('share', { from: 'scent_match' })
    try {
      if (navigator.share) await navigator.share({ title: t('My scent style', 'আমার ঘ্রাণের ধরন'), url })
      else { await navigator.clipboard.writeText(url); toast.success(t('Link copied', 'লিংক কপি হয়েছে')) }
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') toast.error(t('Could not share. Please copy the address bar.', 'শেয়ার করা গেল না। ঠিকানা কপি করুন।'))
    }
  }
  const budget = (v: string) => setWants({ ...wants, max: v ? Number(v) : null })

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div className="space-y-6">
        <section className="rounded-2xl border border-black/10 bg-white p-4 sm:p-6" aria-labelledby="love-h">
          <h2 id="love-h" className="mb-1 font-serif text-xl font-semibold text-[#1a1a1a]"><L en="Perfumes you love" bn="যে পারফিউম আপনার প্রিয়" /></h2>
          <p className="mb-4 text-sm text-gray-600"><L en="Pick two or three for the sharpest matches." bn="ভালো মিলের জন্য দুই-তিনটি বেছে নিন।" /></p>
          {taste.love.length < MAX_LOVE && (
            <PerfumePicker
              title={<L en="Search a perfume" bn="পারফিউম খুঁজুন" />}
              placeholder={t('e.g. Khamrah', 'যেমন Khamrah')}
              perfumes={free}
              onPick={(p) => p && pick('love', p)}
            />
          )}
          {loved.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2" aria-label={t('Perfumes you love', 'আপনার প্রিয় পারফিউম')}>
              {loved.map((p) => <Chip key={p.slug} p={p} tone="love" onRemove={() => update(removeFrom(taste, p.slug))} />)}
            </ul>
          )}
          {taste.love.length < MAX_LOVE && start.length > 0 && (
            <div className="mt-5">
              <p className={labelClass}><L en="Or tap ones you know" bn="অথবা চেনা কোনোটা ছুঁয়ে দিন" /></p>
              <ul className="flex flex-wrap gap-2">
                {start.filter((p) => !chosen.has(p.slug)).map((p) => (
                  <li key={p.slug}>
                    <button type="button" onClick={() => pick('love', p)} className="inline-flex min-h-[44px] max-w-full items-center gap-2 rounded-full border border-black/10 bg-white py-1 pl-1.5 pr-3 text-sm hover:border-[#d4af37]">
                      <Thumb p={p} /><span className="truncate">{p.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-black/10 bg-white p-4 sm:p-6" aria-labelledby="hate-h">
          <h2 id="hate-h" className="mb-1 font-serif text-xl font-semibold text-[#1a1a1a]"><L en="One you cannot stand" bn="যেটা একদম সহ্য হয় না" /></h2>
          <p className="mb-4 text-sm text-gray-600"><L en="Optional. We will steer you away from what made you flinch." bn="ঐচ্ছিক। যা খারাপ লেগেছে তা থেকে দূরে রাখব।" /></p>
          {taste.hate.length < MAX_HATE && (
            <PerfumePicker
              title={<L en="Search a perfume" bn="পারফিউম খুঁজুন" />}
              placeholder={t('e.g. a too-sweet one', 'যেমন খুব মিষ্টি কোনোটা')}
              perfumes={free}
              onPick={(p) => p && pick('hate', p)}
            />
          )}
          {hated.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2" aria-label={t('Perfumes you dislike', 'আপনার অপছন্দের পারফিউম')}>
              {hated.map((p) => <Chip key={p.slug} p={p} tone="hate" onRemove={() => update(removeFrom(taste, p.slug))} />)}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-black/10 bg-white p-4 sm:p-6" aria-labelledby="want-h">
          <h2 id="want-h" className="mb-4 font-serif text-xl font-semibold text-[#1a1a1a]"><L en="What suits you" bn="আপনার সুবিধা" /></h2>
          <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
            <div>
              <label htmlFor="sm-budget" className={labelClass}><L en="Budget" bn="বাজেট" /></label>
              <select id="sm-budget" className={fieldClass} value={wants.max ?? ''} onChange={(e) => budget(e.target.value)}>
                <option value="">{t('Any', 'যেকোনো')}</option>
                {BUDGETS.map((b) => <option key={b} value={b}>{t(`Up to ${formatTaka(b)}`, `${formatTaka(b)} পর্যন্ত`)}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="sm-size" className={labelClass}><L en="Size" bn="সাইজ" /></label>
              <select id="sm-size" className={fieldClass} value={wants.size} onChange={(e) => setWants({ ...wants, size: e.target.value as Wants['size'] })}>
                <option value="any">{t('Any', 'যেকোনো')}</option>
                <option value="small">{t('Decant or small', 'ডিক্যান্ট বা ছোট')}</option>
                <option value="bottle">{t('Full bottle', 'পুরো বোতল')}</option>
              </select>
            </div>
            <div>
              <label htmlFor="sm-for" className={labelClass}><L en="For" bn="কার জন্য" /></label>
              <select id="sm-for" className={fieldClass} value={wants.gender} onChange={(e) => setWants({ ...wants, gender: e.target.value as Wants['gender'] })}>
                <option value="">{t('Anyone', 'যে কেউ')}</option>
                <option value="men">{t('Men', 'ছেলে')}</option>
                <option value="women">{t('Women', 'মেয়ে')}</option>
                <option value="unisex">{t('Unisex', 'ইউনিসেক্স')}</option>
              </select>
            </div>
          </div>
          <label className="mt-4 flex min-h-[44px] cursor-pointer items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={wants.stock} onChange={(e) => setWants({ ...wants, stock: e.target.checked })} className="h-4 w-4 accent-[#1a1a1a]" />
            <L en="Only what is in stock" bn="শুধু স্টকে থাকা" />
          </label>
        </section>
      </div>

      <section id="matches" aria-live="polite" aria-labelledby="matches-h" className="min-w-0 scroll-mt-24">
        {loved.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-black/15 bg-white/60 p-8 text-center">
            <h2 id="matches-h" className="mb-2 font-serif text-xl font-semibold text-[#1a1a1a]"><L en="Your matches appear here" bn="আপনার মিলগুলো এখানে দেখাবে" /></h2>
            <p className="mx-auto max-w-sm text-sm text-gray-600"><L en="Pick one perfume you love and we will find others you are likely to enjoy, with today's cheapest price." bn="আপনার প্রিয় একটি পারফিউম বেছে নিন। আজকের সবচেয়ে কম দামসহ আপনার পছন্দ হতে পারে এমন আরও পারফিউম দেখাব।" /></p>
          </div>
        ) : (
          <>
            <div className="mb-6 rounded-2xl border border-black/10 bg-white p-4 sm:p-6">
              <h2 id="matches-h" className="mb-3 font-serif text-xl font-semibold text-[#1a1a1a]"><L en="Your scent style" bn="আপনার ঘ্রাণের ধরন" /></h2>
              {style.words.length > 0 ? (
                <p className="mb-2 font-serif text-2xl capitalize text-[#1a1a1a]"><Accords names={style.words} sep=' · ' /></p>
              ) : (
                <p className="mb-2 text-sm text-gray-600"><L en="These perfumes have no style notes yet, so we matched on notes alone." bn="এই পারফিউমগুলোর ধরনের তথ্য নেই, তাই শুধু নোট দেখে মিলিয়েছি।" /></p>
              )}
              {style.seasons.length > 0 && (
                <p className="text-sm text-gray-600">{SEASON_LINE[style.seasons.length === 2 ? 'both' : style.seasons[0]][bn ? 'bn' : 'en']}</p>
              )}
              <div className="mt-4 flex flex-wrap gap-3">
                <button type="button" onClick={share} className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#d4af37] px-5 text-sm font-semibold text-[#1a1a1a] hover:brightness-95">
                  <Share2 className="h-4 w-4" aria-hidden /> <L en="Share my taste" bn="আমার পছন্দ শেয়ার করুন" />
                </button>
                <button type="button" onClick={() => update({ love: [], hate: [] })} className="inline-flex min-h-[44px] items-center rounded-full border border-black/15 bg-white px-5 text-sm font-medium hover:border-[#d4af37]">
                  <L en="Start over" bn="নতুন করে শুরু" />
                </button>
              </div>
            </div>

            {matches.length > 0 ? (
              <>
                <ul className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3">
                  {matches.map((m) => <MatchCard key={m.p.slug} m={m} />)}
                </ul>
                <p className="mt-4 text-xs text-gray-500"><L en="Based on notes and style only. How a scent wears on your skin can differ." bn="শুধু নোট আর ধরনের হিসাবে। আপনার ত্বকে ঘ্রাণ আলাদা হতে পারে।" /></p>
              </>
            ) : (
              <p className="rounded-2xl border border-black/10 bg-white p-6 text-sm text-gray-600">
                <L en="Nothing fits all of that. Try a higher budget, or untick the stock box to see perfumes that are sold out." bn="এতগুলো শর্তে কিছু মিলল না। বাজেট বাড়ান, অথবা ‘শুধু স্টকে থাকা’ টিকচিহ্ন তুলে দিন।" />
              </p>
            )}
          </>
        )}
      </section>

      {loved.length > 0 && !atMatches && (
        <a href="#matches" className="fixed bottom-4 left-1/2 z-30 inline-flex min-h-[44px] -translate-x-1/2 items-center gap-2 rounded-full bg-[#1a1a1a] px-5 text-sm font-medium text-[#f8f7f3] shadow-lg lg:hidden">
          <L en="See my matches" bn="আমার মিলগুলো দেখুন" /> <ArrowDown className="h-4 w-4" aria-hidden />
        </a>
      )}
    </div>
  )
}
