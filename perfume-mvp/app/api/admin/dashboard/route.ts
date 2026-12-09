import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabaseAdmin'
import { requireAdmin } from '@/lib/adminAuth'

export const dynamic = 'force-dynamic'

const DAY = 24 * 60 * 60 * 1000
// Bangladesh is UTC+6 with no DST: "today" starts at 18:00 UTC the previous day.
function dhakaMidnight(now = Date.now()) {
  const shifted = new Date(now + 6 * 60 * 60 * 1000)
  shifted.setUTCHours(0, 0, 0, 0)
  return new Date(shifted.getTime() - 6 * 60 * 60 * 1000)
}

type Ev = { event: string; path: string | null; session_id: string | null; created_at: string; meta: Record<string, unknown> | null }

function top<T extends string>(items: T[], n: number) {
  const m = new Map<T, number>()
  for (const i of items) m.set(i, (m.get(i) ?? 0) + 1)
  return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([name, count]) => ({ name, count }))
}

export async function GET() {
  const { response } = await requireAdmin()
  if (response) return response

  const db = createAdminClient()
  const now = Date.now()
  const today = dhakaMidnight(now).toISOString()
  const week = new Date(now - 7 * DAY).toISOString()
  const fiveMin = new Date(now - 5 * 60 * 1000).toISOString()
  const count = (table: string, since?: string, extra?: (q: any) => any) => { // eslint-disable-line @typescript-eslint/no-explicit-any
    let q = db.from(table).select('id', { count: 'exact', head: true })
    if (since) q = q.gte('created_at', since)
    if (extra) q = extra(q)
    return q.then((r) => r.count ?? 0)
  }

  const [
    usersTotal, usersToday, usersWeek, newestUsers,
    listingsTotal, listingsToday, listingsWeek, newestListings,
    reviewsToday, reviewsWeek, flaggedReviews,
    sellerReviewsWeek, flaggedSellerReviews,
    blogPending, topPosts,
    perfumesTotal, perfumesUnverified, perfumeNotes,
    events,
  ] = await Promise.all([
    count('profiles'), count('profiles', today), count('profiles', week),
    db.from('profiles').select('username, display_name, created_at').order('created_at', { ascending: false }).limit(5).then((r) => r.data ?? []),
    count('listings', undefined, (q) => q.eq('status', 'active')), count('listings', today), count('listings', week),
    db.from('listings').select('brand, perfume_name, price, created_at').order('created_at', { ascending: false }).limit(5).then((r) => r.data ?? []),
    count('reviews', today), count('reviews', week), count('reviews', undefined, (q) => q.eq('is_flagged', true).eq('is_hidden', false)),
    count('seller_reviews', week), count('seller_reviews', undefined, (q) => q.eq('is_flagged', true).eq('is_hidden', false)),
    count('blog_posts', undefined, (q) => q.eq('status', 'pending_review')),
    db.from('blog_posts').select('title, slug, view_count').eq('status', 'published').order('view_count', { ascending: false }).limit(5).then((r) => r.data ?? []),
    count('perfumes'), count('perfumes', undefined, (q) => q.eq('is_verified', false)),
    db.from('perfumes').select('top_notes, heart_notes, base_notes').range(0, 4999).then((r) => r.data ?? []),
    db.from('site_events').select('event, path, session_id, created_at, meta').gte('created_at', week).order('created_at', { ascending: false }).limit(20000).then((r) => (r.data ?? []) as Ev[]),
  ])

  const emptyNotes = perfumeNotes.filter((p) => !(p.top_notes?.length || p.heart_notes?.length || p.base_notes?.length)).length

  const todayEv = events.filter((e) => e.created_at >= today)
  const views = (list: Ev[]) => list.filter((e) => e.event === 'page_view')
  const uniq = (list: Ev[]) => new Set(list.map((e) => e.session_id)).size

  // Last 7 Dhaka days: visitors (unique sessions) per day
  const midnight = dhakaMidnight(now).getTime()
  const daily = Array.from({ length: 7 }, (_, i) => {
    const start = midnight - (6 - i) * DAY
    const end = start + DAY
    const dayEv = events.filter((e) => { const t = Date.parse(e.created_at); return t >= start && t < end })
    return { date: new Date(start + 6 * 60 * 60 * 1000).toISOString().slice(0, 10), visitors: uniq(dayEv), pageviews: views(dayEv).length }
  })

  const liveEv = events.filter((e) => e.created_at >= fiveMin)

  // Housekeeping: ~2% of loads prune events older than 90 days.
  if (Math.random() < 0.02) void db.rpc('prune_site_events')

  return NextResponse.json({
    generatedAt: new Date(now).toISOString(),
    live: { visitors5m: uniq(liveEv), pagesNow: top(views(liveEv).map((e) => e.path ?? '/'), 5), feed: events.slice(0, 40).map((e) => ({ event: e.event, path: e.path, created_at: e.created_at, meta: e.meta })) },
    traffic: {
      visitorsToday: uniq(todayEv), pageviewsToday: views(todayEv).length,
      visitors7d: uniq(events), pageviews7d: views(events).length,
      daily,
      topPagesToday: top(views(todayEv).map((e) => e.path ?? '/'), 8),
      actionsToday: top(todayEv.filter((e) => e.event !== 'page_view').map((e) => e.event), 8),
    },
    people: { usersTotal, usersToday, usersWeek, newestUsers },
    marketplace: { listingsTotal, listingsToday, listingsWeek, newestListings },
    attention: {
      flaggedReviews, flaggedSellerReviews, blogPending, perfumesUnverified,
      reviewsToday, reviewsWeek, sellerReviewsWeek,
    },
    content: { perfumesTotal, emptyNotes, topPosts },
  })
}
