'use client'

import { useState } from 'react'
import Link from 'next/link'
import { X } from 'lucide-react'
import { L, useLang } from '@/lib/lang'
import { formatTaka } from '@/lib/listingUtils'
import { allNotes, type FinderPerfume } from '@/lib/finder'
import { FAMILIES, profile, warmth } from '@/lib/compareProfile'

/** One colour per column, in a fixed colour-blind-safe order. */
export const COLORS = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100']
const LEAN = ['very_masculine', 'masculine', 'unisex', 'feminine', 'very_feminine']
const R = 110
const point = (i: number, v: number) => {
  const a = (Math.PI * 2 * i) / FAMILIES.length - Math.PI / 2
  return [Math.cos(a) * R * v, Math.sin(a) * R * v]
}
/** Square root and a small floor, so weaker sides still show and every perfume reads as a shape. Order is unchanged. */
const spoke = (v: number) => 0.12 + 0.88 * Math.sqrt(v)
const path = (values: number[]) => values.map((v, i) => point(i, v).join(',')).join(' ')

const Dot = ({ i }: { i: number }) => <span aria-hidden className="inline-block h-3 w-3 shrink-0 rounded-full" style={{ background: COLORS[i] }} />
const Card = ({ title, children }: { title: React.ReactNode; children: React.ReactNode }) => (
  <section className="rounded-2xl border border-black/10 bg-white p-4 sm:p-5">
    <h2 className="mb-3 text-sm font-semibold text-[#1a1a1a]">{title}</h2>
    {children}
  </section>
)

/** A line with one numbered marker per perfume. */
function Track({ left, right, marks }: { left: React.ReactNode; right: React.ReactNode; marks: { i: number; at: number; label: string }[] }) {
  return (
    <div>
      <div className="relative h-7">
        <div className="absolute inset-x-0 top-3 h-1 rounded-full bg-gray-200" />
        {marks.map((m, k) => (
          <span
            key={m.i}
            role="img"
            title={m.label}
            aria-label={m.label}
            className="absolute grid h-6 w-6 -translate-x-1/2 place-items-center rounded-full text-[11px] font-bold text-white ring-2 ring-white"
            // Markers on the same spot fan out so none hides another.
            style={{ left: `calc(12px + (100% - 24px) * ${m.at} + ${marks.slice(0, k).filter((o) => Math.abs(o.at - m.at) < 0.04).length * 14}px)`, top: 2, background: COLORS[m.i] }}
          >
            {m.i + 1}
          </span>
        ))}
      </div>
      <div className="flex justify-between text-xs text-gray-500"><span>{left}</span><span>{right}</span></div>
    </div>
  )
}

function PriceBars({ picked, size, title }: { picked: FinderPerfume[]; size: 'small' | 'bottle'; title: React.ReactNode }) {
  const perMl = picked.map((p) => (p[size] ? p[size][0] / p[size][1] : null))
  const max = Math.max(...perMl.map((v) => v ?? 0))
  if (!max) return null
  return (
    <div className="mb-3">
      <p className="mb-1 text-xs font-semibold text-gray-600">{title}</p>
      {picked.map((p, i) => (
        <Link key={p.slug} href={`/fragrance/${p.slug}`} className="flex min-h-[32px] items-center gap-2 text-xs hover:underline">
          <Dot i={i} />
          <span className="w-20 shrink-0 truncate sm:w-40">{p.name}</span>
          <span className="h-2.5 flex-1">
            {perMl[i] !== null && <span className="block h-full rounded-r" style={{ width: `${(perMl[i]! / max) * 100}%`, background: COLORS[i] }} />}
          </span>
          <span className="w-32 shrink-0 text-right tabular-nums">
            {p[size] ? <><strong>{formatTaka(Math.round(perMl[i]!))}</strong>/ml <span className="text-gray-500">({p[size][1]} ml)</span></> : '—'}
          </span>
        </Link>
      ))}
    </div>
  )
}

export default function CompareVisuals({ picked, onRemove }: { picked: FinderPerfume[]; onRemove: (slug: string) => void }) {
  const bn = useLang() === 'bn'
  const [focus, setFocus] = useState<string | null>(null)
  const shapes = picked.map(profile)
  const known = picked.map((p, i) => ({ p, i, shape: shapes[i] })).filter((x): x is { p: FinderPerfume; i: number; shape: number[] } => !!x.shape)
  // A perfume removed while highlighted must not leave the others faded.
  const focused = known.some((x) => x.p.slug === focus) ? focus : null

  /** The perfume with the lowest value, only when there is a clear one. */
  const best = (value: (p: FinderPerfume, i: number) => number | null) => {
    const scored = picked.map((p, i) => ({ p, i, v: value(p, i) })).filter((x): x is { p: FinderPerfume; i: number; v: number } => x.v !== null)
    if (scored.length < 2) return null
    scored.sort((a, b) => a.v - b.v)
    return Math.abs(scored[0].v - scored[1].v) < 0.02 ? null : scored[0]
  }
  const verdicts = [
    { en: 'Fresher, for hot days', bn: 'বেশি ফ্রেশ, গরমের জন্য', win: best((_, i) => (shapes[i] ? warmth(shapes[i]!) : null)) },
    { en: 'Warmer, for cool days', bn: 'বেশি ওয়ার্ম, ঠান্ডার জন্য', win: best((_, i) => (shapes[i] ? -warmth(shapes[i]!) : null)) },
    { en: 'Cheaper to try', bn: 'ট্রাই করা সস্তা', win: best((p) => p.small?.[0] ?? null) },
    { en: 'Cheaper bottle per ml', bn: 'বোতলে প্রতি ml সস্তা', win: best((p) => (p.bottle ? p.bottle[0] / p.bottle[1] : null)) },
  ].flatMap((v) => (v.win ? [{ ...v, win: v.win }] : []))

  const lower = (p: FinderPerfume) => [...new Set(allNotes(p).map((n) => n.toLowerCase()))]
  const pairs = picked.flatMap((a, i) => picked.slice(i + 1).map((b, k) => {
    const theirs = new Set(lower(b))
    const shared = lower(a).filter((n) => theirs.has(n))
    return { a, b, i, j: i + 1 + k, shared, total: new Set([...lower(a), ...theirs]).size }
  }))

  return (
    <div className="mb-6 space-y-4">
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {picked.map((p, i) => (
          <li key={p.slug} className="relative flex flex-col rounded-2xl border border-black/10 border-t-4 bg-white p-3" style={{ borderTopColor: COLORS[i] }}>
            <button type="button" onClick={() => onRemove(p.slug)} aria-label={`Remove ${p.name}`} className="absolute right-0 top-0 z-10 grid h-11 w-11 place-items-center text-gray-500 hover:text-black">
              <X className="h-4 w-4" />
            </button>
            <Link href={`/fragrance/${p.slug}`} className="group flex-1">
              {p.image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.image} alt="" className="mx-auto mb-2 h-36 w-full object-contain transition-transform group-hover:scale-105 sm:h-44" />
              )}
              <span className="flex items-center gap-1.5 text-xs text-gray-500"><Dot i={i} /> {i + 1} · {p.brand}</span>
              <span className="block font-semibold group-hover:text-[#8a6d00]">{p.name}</span>
            </Link>
            <Link href={`/fragrance/${p.slug}`} className="mt-3 flex min-h-[44px] items-center justify-center rounded-full bg-[#1a1a1a] px-3 text-center text-xs font-semibold text-white hover:bg-black/80">
              <L en="Details & where to buy" bn="বিস্তারিত ও কোথায় পাবেন" />
            </Link>
          </li>
        ))}
      </ul>

      {verdicts.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {verdicts.map((v) => (
            <li key={v.en}>
              <Link href={`/fragrance/${v.win.p.slug}`} className="block h-full rounded-2xl border border-black/10 bg-white p-3 hover:border-[#d4af37]">
                <span className="block text-xs text-gray-500"><L en={v.en} bn={v.bn} /></span>
                <span className="mt-1 flex items-center gap-1.5 text-sm font-semibold"><Dot i={v.win.i} /> {v.win.p.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {known.length > 0 && (
          <Card title={<L en="Scent shape" bn="ঘ্রাণের আকৃতি" />}>
            <svg viewBox="-170 -135 340 265" className="mx-auto w-full max-w-md" role="img" aria-label={known.map((x) => `${x.p.name}: ${FAMILIES.map((f, k) => `${f.en} ${Math.round(x.shape[k] * 100)}`).join(', ')}`).join('. ')}>
              {[0.25, 0.5, 0.75, 1].map((s) => <polygon key={s} points={path(FAMILIES.map(() => s))} fill="none" stroke="#e5e7eb" />)}
              {FAMILIES.map((f, k) => {
                const [x, y] = point(k, 1), [tx, ty] = point(k, 1.16)
                return (
                  <g key={f.en}>
                    <line x2={x} y2={y} stroke="#e5e7eb" />
                    <text x={tx} y={ty} textAnchor={Math.abs(tx) < 10 ? 'middle' : tx > 0 ? 'start' : 'end'} dominantBaseline="middle" fontSize="12" fill="#4b5563">{bn ? f.bn : f.en}</text>
                  </g>
                )
              })}
              {known.map(({ p, i, shape }) => (
                <g key={p.slug} opacity={focused && focused !== p.slug ? 0.12 : 1} style={{ transition: 'opacity .2s' }} onMouseEnter={() => setFocus(p.slug)} onMouseLeave={() => setFocus(null)}>
                  <polygon points={path(shape.map(spoke))} fill={COLORS[i]} fillOpacity={0.14} stroke={COLORS[i]} strokeWidth={2} strokeLinejoin="round" />
                  {shape.map((v, k) => (
                    <circle key={k} cx={point(k, spoke(v))[0]} cy={point(k, spoke(v))[1]} r={4} fill={COLORS[i]} stroke="#fff" strokeWidth={1.5}>
                      <title>{`${p.name} · ${FAMILIES[k].en} ${Math.round(v * 100)}%`}</title>
                    </circle>
                  ))}
                </g>
              ))}
            </svg>
            <ul className="flex flex-wrap justify-center gap-2">
              {known.map(({ p, i }) => (
                <li key={p.slug}>
                  <button type="button" aria-pressed={focused === p.slug} onClick={() => setFocus(focused === p.slug ? null : p.slug)} className="flex min-h-[44px] items-center gap-1.5 rounded-full border border-black/10 px-3 text-xs aria-pressed:border-black/60 aria-pressed:font-semibold">
                    <Dot i={i} /> {p.name}
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-gray-500">
              <L en="Worked out from the listed notes. A longer spoke means more of that side compared with the rest of the same perfume, not a stronger smell." bn="নোটের তালিকা থেকে হিসাব করা। লম্বা দাগ মানে ঐ পারফিউমে এই দিকটা বেশি, গন্ধ বেশি কড়া নয়।" />
            </p>
          </Card>
        )}

        <div className="space-y-4">
          {known.length > 0 && (
            <Card title={<L en="Which weather?" bn="কোন আবহাওয়ায়?" />}>
              <Track
                left={<L en="☀️ Hot & humid" bn="☀️ গরম ও বর্ষা" />}
                right={<L en="Winter ❄️" bn="শীত ❄️" />}
                marks={known.map(({ p, i, shape }) => ({ i, at: warmth(shape), label: `${p.name}: ${Math.round(warmth(shape) * 100)}% towards winter` }))}
              />
              <p className="mt-2 text-xs text-gray-500"><L en="An estimate from the notes, not a test on skin." bn="নোট থেকে অনুমান, স্কিনে পরীক্ষা নয়।" /></p>
            </Card>
          )}
          {picked.some((p) => LEAN.includes(p.gender ?? '')) && (
            <Card title={<L en="Who it leans to" bn="কার জন্য" />}>
              <Track
                left={<L en="Men" bn="ছেলে" />}
                right={<L en="Women" bn="মেয়ে" />}
                marks={picked.flatMap((p, i) => (LEAN.includes(p.gender ?? '') ? [{ i, at: LEAN.indexOf(p.gender!) / 4, label: `${p.name}: ${p.gender!.replace('_', ' ')}` }] : []))}
              />
              <p className="mt-2 text-center text-xs text-gray-500"><L en="Middle = unisex" bn="মাঝখানে = ইউনিসেক্স" /></p>
            </Card>
          )}
          {pairs.length > 0 && (
            <Card title={<L en="Notes in common" bn="কয়টা নোট মেলে" />}>
              <ul className="space-y-3">
                {pairs.filter((x) => x.total > 0).map((x) => (
                  <li key={`${x.a.slug}-${x.b.slug}`}>
                    <div className="flex items-center gap-2">
                      <Dot i={x.i} /><Dot i={x.j} />
                      <span className="h-2.5 flex-1 rounded-full bg-gray-100"><span className="block h-full rounded-full bg-[#d4af37]" style={{ width: `${(x.shared.length / x.total) * 100}%` }} /></span>
                      <strong className="text-sm tabular-nums">{x.shared.length} <L en="of" bn="/" /> {x.total}</strong>
                    </div>
                    <p className="mt-1 text-xs text-gray-500">
                      {x.shared.length ? <><L en="Both have" bn="দুটোতেই আছে" />: {x.shared.join(', ')}</> : <L en="No shared notes" bn="কোনো নোট মেলে না" />}
                    </p>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>

      {picked.some((p) => p.small || p.bottle) && (
        <Card title={<L en="Price per ml (shorter is cheaper)" bn="প্রতি ml দাম (ছোট দাগ = সস্তা)" />}>
          <PriceBars picked={picked} size="small" title={<L en="Cheapest decant" bn="কম দামের ডিক্যান্ট" />} />
          <PriceBars picked={picked} size="bottle" title={<L en="Cheapest bottle" bn="কম দামের বোতল" />} />
        </Card>
      )}
    </div>
  )
}
