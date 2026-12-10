// Server-only Google Analytics 4 reader for the superadmin dashboard.
// Uses the OAuth refresh token of the GA owner (no service account) and the Data API over plain fetch.
type Named = { name: string; count: number }
export type GaSnapshot = {
  live5m: number
  live30m: number
  pagesNow: Named[]
  daily: { date: string; visitors: number; pageviews: number }[]
  week: { visitors: number; pageviews: number }
}

type Row = { dimensionValues?: { value: string }[]; metricValues?: { value: string }[] }
const API = 'https://analyticsdata.googleapis.com/v1beta'

let tokenCache: { value: string; exp: number } | null = null
async function accessToken(): Promise<string> {
  if (tokenCache && tokenCache.exp > Date.now() + 30_000) return tokenCache.value
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: process.env.GA_CLIENT_ID!,
      client_secret: process.env.GA_CLIENT_SECRET!,
      refresh_token: process.env.GA_REFRESH_TOKEN!,
      grant_type: 'refresh_token',
    }),
  })
  if (!res.ok) throw new Error(`GA token ${res.status}`)
  const j = await res.json()
  tokenCache = { value: j.access_token, exp: Date.now() + j.expires_in * 1000 }
  return tokenCache.value
}

async function report(kind: 'runReport' | 'runRealtimeReport', body: object): Promise<Row[]> {
  const res = await fetch(`${API}/properties/${process.env.GA_PROPERTY_ID}:${kind}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${await accessToken()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) throw new Error(`GA ${kind} ${res.status}`)
  return ((await res.json()).rows ?? []) as Row[]
}

const num = (r: Row | undefined, i: number) => Number(r?.metricValues?.[i]?.value ?? 0)

// shortcut: in-memory cache per server instance, fine at one admin viewer; use a shared cache if it ever matters.
let snap: { at: number; data: GaSnapshot | null } | null = null

/** Returns null when GA isn't configured or the call fails, so the dashboard can fall back. */
export async function gaSnapshot(): Promise<GaSnapshot | null> {
  if (!process.env.GA_PROPERTY_ID || !process.env.GA_CLIENT_ID || !process.env.GA_CLIENT_SECRET || !process.env.GA_REFRESH_TOKEN) return null
  if (snap && Date.now() - snap.at < 60_000) return snap.data
  try {
    const [live, pages, daily, week] = await Promise.all([
      report('runRealtimeReport', {
        metrics: [{ name: 'activeUsers' }],
        minuteRanges: [{ name: 'm5', startMinutesAgo: 4, endMinutesAgo: 0 }, { name: 'm30', startMinutesAgo: 29, endMinutesAgo: 0 }],
      }),
      report('runRealtimeReport', {
        dimensions: [{ name: 'unifiedScreenName' }], metrics: [{ name: 'activeUsers' }],
        orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }], limit: 5,
      }),
      report('runReport', {
        dateRanges: [{ startDate: '6daysAgo', endDate: 'today' }],
        dimensions: [{ name: 'date' }], metrics: [{ name: 'activeUsers' }, { name: 'screenPageViews' }],
        orderBys: [{ dimension: { dimensionName: 'date' } }],
      }),
      report('runReport', { dateRanges: [{ startDate: '6daysAgo', endDate: 'today' }], metrics: [{ name: 'activeUsers' }, { name: 'screenPageViews' }] }),
    ])
    const pick = (name: string) => num(live.find((r) => r.dimensionValues?.[0]?.value === name), 0)
    const data: GaSnapshot = {
      live5m: pick('m5'),
      live30m: pick('m30'),
      pagesNow: pages.map((r) => ({ name: r.dimensionValues?.[0]?.value ?? '', count: num(r, 0) })),
      daily: daily.map((r) => {
        const d = r.dimensionValues?.[0]?.value ?? ''
        return { date: `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`, visitors: num(r, 0), pageviews: num(r, 1) }
      }),
      week: { visitors: num(week[0], 0), pageviews: num(week[0], 1) },
    }
    snap = { at: Date.now(), data }
    return data
  } catch (e) {
    console.error('GA snapshot failed', e)
    snap = { at: Date.now(), data: null }
    return null
  }
}
