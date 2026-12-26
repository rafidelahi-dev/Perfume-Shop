'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import PerfumePicker from '@/app/fragrances/PerfumePicker'
import { L, useLang } from '@/lib/lang'
import { track } from '@/lib/analytics'
import { useFinderData } from '@/lib/hooks/useFinderData'
import { allNotes } from '@/lib/finder'
import { addTo, bandLabel, fitFor, knownPerfumes, tasteToQuery, whyLines } from '@/lib/taste'
import { saveTaste, useSavedTaste } from '@/lib/tasteStore'

const box = 'mb-8 rounded-2xl border border-black/5 bg-white p-6'
const cta = 'inline-flex min-h-[44px] items-center justify-center rounded-full border border-[#d4af37] px-5 text-sm font-medium text-[#7a5c0c] transition hover:bg-[#fbf3dc]'

/** Compares this perfume with the ones the visitor loves (saved on their device) and says how likely they are to enjoy it. */
export default function WillILikeIt({ slug, name }: { slug: string; name: string }) {
  const bn = useLang() === 'bn'
  const saved = useSavedTaste()
  const [asked, setAsked] = useState(false)
  const { perfumes, weights, ready, failed, retry } = useFinderData(saved.love.length > 0 || asked)
  const shown = useRef(false)

  const p = perfumes.find((x) => x.slug === slug)
  const loved = knownPerfumes(perfumes, saved.love)
  const hated = knownPerfumes(perfumes, saved.hate)
  const fit = p && loved.length ? fitFor(p, loved, hated, weights) : null
  const hasNotes = !!p && (allNotes(p).length > 0 || p.accords.length > 0)

  useEffect(() => {
    if (fit && hasNotes && !shown.current) { shown.current = true; track('will_like_view', { pct: fit.pct }) }
  }, [fit, hasNotes])

  const title = <h2 className="mb-3 font-serif text-lg font-semibold text-[#1a1a1a]"><L en="Will I like it?" bn="এটা কি আমার পছন্দ হবে?" /></h2>
  const matchesHref = `/scent-match?${tasteToQuery(saved)}`

  if (saved.love.length === 0 && !asked) {
    return (
      <section className={box} aria-label="Will I like it?">
        {title}
        <p className="mb-4 text-sm text-gray-600">
          <L en={`Tell us one perfume you love and we will check how well ${name} fits your taste.`} bn={`আপনার প্রিয় একটি পারফিউমের নাম বলুন। ${name} আপনার পছন্দের সাথে কতটা মেলে তা দেখে দিই।`} />
        </p>
        <button type="button" className={cta} onClick={() => { setAsked(true); track('will_like_open') }}>
          <L en="Check it for me" bn="আমার জন্য দেখুন" />
        </button>
      </section>
    )
  }
  if (failed) {
    return (
      <section className={box} role="alert">
        {title}
        <L en="Could not load perfumes." bn="লোড করা গেল না।" />{' '}
        <button type="button" onClick={() => retry()} className="min-h-[44px] underline"><L en="Try again" bn="আবার চেষ্টা করুন" /></button>
      </section>
    )
  }
  if (!ready) return <section className={box} role="status">{title}<p className="text-sm text-gray-600"><L en="Checking…" bn="দেখা হচ্ছে…" /></p></section>

  if (!p || !hasNotes) {
    return (
      <section className={box}>
        {title}
        <p className="text-sm text-gray-600"><L en="We do not have enough notes for this perfume yet to compare it with your taste." bn="আপনার পছন্দের সাথে মেলানোর মতো নোটের তথ্য এই পারফিউমের এখনও নেই।" /></p>
      </section>
    )
  }
  if (saved.love.includes(slug) || saved.hate.includes(slug)) {
    const likes = saved.love.includes(slug)
    return (
      <section className={box}>
        {title}
        <p className="mb-4 text-sm text-gray-600">
          {likes ? <L en="You already told us you love this one." bn="আপনি আগেই জানিয়েছেন এটা আপনার প্রিয়।" /> : <L en="You told us this one is not for you." bn="আপনি আগেই জানিয়েছেন এটা আপনার পছন্দ নয়।" />}
        </p>
        <Link href={matchesHref} className={cta}><L en="See your matches" bn="আপনার মিলগুলো দেখুন" /></Link>
      </section>
    )
  }
  if (!fit) {
    return (
      <section className={box}>
        {title}
        <PerfumePicker
          title={<L en="A perfume you love" bn="আপনার প্রিয় একটি পারফিউম" />}
          placeholder={bn ? 'নাম লিখুন' : 'Type a name'}
          perfumes={perfumes.filter((x) => x.slug !== slug)}
          onPick={(x) => { if (x) { track('taste_pick', { kind: 'love', slug: x.slug }); saveTaste(addTo(saved, 'love', x.slug)) } }}
        />
        <p className="mt-3 text-xs text-gray-500"><L en="Saved on this device only." bn="শুধু এই ডিভাইসে সেভ থাকে।" /></p>
      </section>
    )
  }

  return (
    <section className={box} aria-label="Will I like it?">
      {title}
      <div className="mb-3 flex items-baseline gap-3">
        <p className="font-serif text-4xl font-bold text-[#1a1a1a]">{fit.pct}%</p>
        <p className="text-sm font-medium text-[#7a5c0c]">{bandLabel(fit.band, bn)}</p>
      </div>
      <div role="img" aria-label={bn ? `${fit.pct}% মিল` : `${fit.pct}% match`} className="mb-4 h-2 overflow-hidden rounded-full bg-gray-100">
        <div className="h-full rounded-full bg-[#d4af37]" style={{ width: `${Math.max(fit.pct, 3)}%` }} />
      </div>
      <div className="mb-4 space-y-1 text-sm leading-relaxed text-gray-600">
        {whyLines(fit, bn).map((line) => <p key={line}>{line}</p>)}
      </div>
      <p className="mb-4 text-xs text-gray-500"><L en="Based on notes and style only. How a scent wears on your skin can differ." bn="শুধু নোট আর ধরনের হিসাবে। আপনার ত্বকে ঘ্রাণ আলাদা হতে পারে।" /></p>
      <Link href={matchesHref} className={cta}><L en="Find more perfumes for my taste" bn="আমার পছন্দের আরও পারফিউম" /></Link>
    </section>
  )
}
