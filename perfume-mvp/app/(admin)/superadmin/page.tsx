'use client'

import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'

type Named = { name: string; count: number }
type Data = {
  generatedAt: string
  live: { visitors5m: number; visitors30m: number | null; pagesNow: Named[]; feed: { event: string; path: string | null; created_at: string; meta: Record<string, unknown> | null }[] }
  traffic: { source: 'ga' | 'tracker'; tracker: { visitors5m: number; visitorsToday: number }; visitorsToday: number; pageviewsToday: number; visitors7d: number; pageviews7d: number; daily: { date: string; visitors: number; pageviews: number }[]; topPagesToday: Named[]; actionsToday: Named[]
    quality: { sessions: number; botSessions: number; uniqueIps: number; singlePagePct: number; topIps: Named[]; topReferrers: Named[]; topCountries: Named[] }
    funnel: { steps: Named[]; errors: Named[] } }
  people: { usersTotal: number; usersToday: number; usersWeek: number; newestUsers: { username: string | null; display_name: string | null; created_at: string }[] }
  marketplace: { listingsTotal: number; listingsToday: number; listingsWeek: number; newestListings: { brand: string | null; perfume_name: string | null; price: number | null; created_at: string }[] }
  attention: { flaggedReviews: number; flaggedSellerReviews: number; blogPending: number; perfumesUnverified: number; reviewsToday: number; reviewsWeek: number; sellerReviewsWeek: number }
  content: { perfumesTotal: number; emptyNotes: number; topPosts: { title: string; slug: string; view_count: number | null }[] }
}

const fmt = (n: number) => n.toLocaleString('en-BD')
const ago = (iso: string) => {
  const s = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000))
  if (s < 60) return `${s}s ago`
  if (s < 3600) return `${Math.floor(s / 60)}m ago`
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`
  return `${Math.floor(s / 86400)}d ago`
}
const dhaka = (iso: string) => new Date(iso).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })

function Card({ title, children, className = '' }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-gray-200 bg-white p-4 ${className}`}>
      <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-gray-500">{title}</h2>
      {children}
    </section>
  )
}
function Stat({ label, value, sub }: { label: string; value: number | string; sub?: string }) {
  return (
    <div>
      <div className="text-2xl font-bold text-gray-900">{typeof value === 'number' ? fmt(value) : value}</div>
      <div className="text-xs text-gray-500">{label}</div>
      {sub && <div className="text-[11px] text-gray-400">{sub}</div>}
    </div>
  )
}
function Rows({ items, empty = 'Nothing yet' }: { items: Named[]; empty?: string }) {
  if (!items.length) return <p className="text-sm text-gray-400">{empty}</p>
  return (
    <ul className="space-y-1 text-sm">
      {items.map((i) => (
        <li key={i.name} className="flex justify-between gap-3"><span className="truncate text-gray-700">{i.name}</span><span className="font-medium text-gray-900">{fmt(i.count)}</span></li>
      ))}
    </ul>
  )
}

export default function AdminDashboard() {
  const { data, isLoading, isError, dataUpdatedAt } = useQuery<Data>({
    queryKey: ['admin-dashboard'],
    queryFn: () => fetch('/api/admin/dashboard').then((r) => { if (!r.ok) throw new Error('Failed'); return r.json() }),
    refetchInterval: 30_000,
  })

  if (isLoading) return <div className="py-20 text-center text-gray-500">Loading dashboard…</div>
  if (isError || !data) return <div className="py-20 text-center text-red-500">Failed to load dashboard. Please refresh.</div>

  const { live, traffic, people, marketplace, attention, content } = data
  const todo = [
    { n: attention.flaggedReviews, label: 'flagged reviews', href: '/superadmin/reviews' },
    { n: attention.flaggedSellerReviews, label: 'flagged seller reviews', href: '/superadmin/reviews' },
    { n: attention.blogPending, label: 'blog posts awaiting review', href: '/superadmin/blog' },
    { n: attention.perfumesUnverified, label: 'unverified perfumes', href: '/superadmin/perfumes' },
    { n: content.emptyNotes, label: 'perfumes with no notes', href: '/superadmin/perfumes' },
  ].filter((t) => t.n > 0)
  const maxV = Math.max(1, ...traffic.daily.map((d) => d.visitors))

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div className="flex items-baseline justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <span className="text-xs text-gray-400">Updated {dataUpdatedAt ? ago(new Date(dataUpdatedAt).toISOString()) : 'now'} · auto-refresh 30s</span>
      </div>

      {todo.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {todo.map((t) => (
            <Link key={t.label} href={t.href} className="rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-sm text-amber-900 hover:bg-amber-100">
              <b>{fmt(t.n)}</b> {t.label}
            </Link>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <Card title="On the site now (5 min)"><Stat label="visitors" value={live.visitors5m} sub={`${traffic.source === 'ga' ? 'Google Analytics' : 'own tracker (GA not connected)'}${live.visitors30m != null ? ` · ${live.visitors30m} in 30 min` : ''}`} /></Card>
        <Card title="Visitors today"><Stat label="unique visitors" value={traffic.visitorsToday} sub={`${fmt(traffic.pageviewsToday)} page views · ${traffic.source === 'ga' ? 'GA' : 'tracker'}`} /></Card>
        <Card title="New signups"><Stat label="today" value={people.usersToday} sub={`${fmt(people.usersWeek)} this week · ${fmt(people.usersTotal)} total`} /></Card>
        <Card title="New listings"><Stat label="today" value={marketplace.listingsToday} sub={`${fmt(marketplace.listingsWeek)} this week · ${fmt(marketplace.listingsTotal)} active`} /></Card>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card title="Visitors, last 7 days" className="md:col-span-2">
          <div className="flex h-32 items-end gap-2">
            {traffic.daily.map((d) => (
              <div key={d.date} className="flex flex-1 flex-col items-center gap-1" title={`${d.date}: ${d.visitors} visitors, ${d.pageviews} page views`}>
                <span className="text-[11px] text-gray-600">{d.visitors}</span>
                <div className="w-full rounded-t bg-[#b8860b]/70" style={{ height: `${Math.max(4, (d.visitors / maxV) * 88)}px` }} />
                <span className="text-[10px] text-gray-400">{d.date.slice(5)}</span>
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-gray-400">{fmt(traffic.visitors7d)} visitors · {fmt(traffic.pageviews7d)} page views in 7 days ({traffic.source === 'ga' ? 'Google Analytics' : 'first-party tracker, bots excluded'}). Raw tracker: {fmt(traffic.tracker.visitors5m)} now, {fmt(traffic.tracker.visitorsToday)} today</p>
        </Card>
        <Card title="Pages being viewed now"><Rows items={live.pagesNow} empty="Nobody in the last 5 minutes" /></Card>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card title="Is today's traffic real?">
          <ul className="space-y-1 text-sm">
            <li className="flex justify-between"><span className="text-gray-700">Sessions (tabs)</span><b>{fmt(traffic.quality.sessions)}</b></li>
            <li className="flex justify-between"><span className="text-gray-700">Flagged as bots</span><b>{fmt(traffic.quality.botSessions)}</b></li>
            <li className="flex justify-between"><span className="text-gray-700">Distinct IPs</span><b>{fmt(traffic.quality.uniqueIps)}</b></li>
            <li className="flex justify-between"><span className="text-gray-700">Saw only 1 page</span><b>{traffic.quality.singlePagePct}%</b></li>
          </ul>
          <p className="mt-2 text-[11px] text-gray-400">Visitor counts above exclude bots. Many sessions from few IPs, or ~100% single-page, means automated traffic.</p>
          <h3 className="mb-1 mt-3 text-[11px] font-semibold uppercase text-gray-400">Busiest IPs (hashed)</h3>
          <Rows items={traffic.quality.topIps} empty="Collecting…" />
        </Card>
        <Card title="Where from (humans, today)">
          <h3 className="mb-1 text-[11px] font-semibold uppercase text-gray-400">Referrers</h3>
          <Rows items={traffic.quality.topReferrers} empty="Collecting…" />
          <h3 className="mb-1 mt-3 text-[11px] font-semibold uppercase text-gray-400">Countries</h3>
          <Rows items={traffic.quality.topCountries} empty="Collecting…" />
        </Card>
        <Card title="Signup funnel (7 days, people)">
          <Rows items={traffic.funnel.steps} />
          <h3 className="mb-1 mt-3 text-[11px] font-semibold uppercase text-gray-400">Signup errors</h3>
          <Rows items={traffic.funnel.errors} empty="None logged" />
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card title="Top pages today"><Rows items={traffic.topPagesToday} /></Card>
        <Card title="What people did today"><Rows items={traffic.actionsToday} empty="No actions yet" /></Card>
        <Card title="Top blog posts (views)">
          {content.topPosts.length === 0 ? <p className="text-sm text-gray-400">No published posts</p> : (
            <ul className="space-y-1 text-sm">
              {content.topPosts.map((p) => <li key={p.slug} className="flex justify-between gap-3"><span className="truncate text-gray-700">{p.title}</span><span className="font-medium">{fmt(p.view_count ?? 0)}</span></li>)}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card title="Newest members">
          <ul className="space-y-1 text-sm">
            {people.newestUsers.map((u, i) => <li key={i} className="flex justify-between gap-3"><span className="truncate text-gray-700">{u.display_name || u.username || 'New user'}</span><span className="text-xs text-gray-400">{ago(u.created_at)}</span></li>)}
          </ul>
          <Link href="/superadmin/sellers" className="mt-2 inline-block text-xs text-[#b8860b] hover:underline">All sellers →</Link>
        </Card>
        <Card title="Newest listings">
          <ul className="space-y-1 text-sm">
            {marketplace.newestListings.map((l, i) => <li key={i} className="flex justify-between gap-3"><span className="truncate text-gray-700">{[l.brand, l.perfume_name].filter(Boolean).join(' ')}</span><span className="text-xs text-gray-400">{ago(l.created_at)}</span></li>)}
          </ul>
          <Link href="/superadmin/listings" className="mt-2 inline-block text-xs text-[#b8860b] hover:underline">All listings →</Link>
        </Card>
        <Card title="Reviews">
          <Stat label="reviews today" value={attention.reviewsToday} sub={`${fmt(attention.reviewsWeek)} this week · ${fmt(attention.sellerReviewsWeek)} seller reviews this week`} />
          <Link href="/superadmin/reviews" className="mt-2 inline-block text-xs text-[#b8860b] hover:underline">Moderate →</Link>
        </Card>
      </div>

      <Card title="Live feed (last 40 events, Dhaka time)">
        {live.feed.length === 0 ? <p className="text-sm text-gray-400">No events yet. They appear as visitors browse.</p> : (
          <ul className="divide-y divide-gray-100 text-sm">
            {live.feed.map((e, i) => (
              <li key={i} className="flex items-center gap-3 py-1.5">
                <span className="w-24 shrink-0 text-xs text-gray-400">{dhaka(e.created_at)}</span>
                <span className="w-36 shrink-0 truncate font-medium text-gray-800">{e.event}</span>
                <span className="truncate text-gray-500">{e.path}{e.meta && Object.keys(e.meta).length ? ` · ${Object.entries(e.meta).map(([k, v]) => `${k}=${String(v)}`).join(', ')}` : ''}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
