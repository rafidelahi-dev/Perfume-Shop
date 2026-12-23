import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { createServerSupabase } from '@/lib/supabaseServer'
import { createAdminClient } from '@/lib/supabaseAdmin'
import { rateLimit, tooManyRequests } from '@/lib/rateLimit'
import { refreshPerfumePage, refreshSellerPages, type ChangedListing } from '@/lib/refreshPages'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const isUuid = (v: unknown): v is string => typeof v === 'string' && UUID.test(v)

/**
 * Browser writes go straight to Supabase, so the browser calls this afterwards to drop cached pages.
 * Callers never choose a URL: pages are looked up from ids. For edits made in SQL, the cron secret
 * may name paths directly: { "paths": ["/blog/some-post", "/blog"] }.
 */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null
  if (!body) return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })

  const secret = process.env.CRON_SECRET
  if (secret && req.headers.get('authorization') === `Bearer ${secret}`) {
    const paths = Array.isArray(body.paths) ? body.paths.filter((p): p is string => typeof p === 'string' && p.startsWith('/')) : []
    paths.forEach((p) => revalidatePath(p))
    return NextResponse.json({ ok: true, refreshed: paths.length })
  }

  const { data: { user } } = await (await createServerSupabase()).auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!(await rateLimit(`refresh:${user.id}`, 60, 60_000))) return tooManyRequests()

  const db = createAdminClient()
  if (isUuid(body.perfumeId)) await refreshPerfumePage(db, body.perfumeId)
  if (isUuid(body.sellerId)) await refreshSellerPages(db, body.sellerId)
  if (Array.isArray(body.listings)) {
    const listings = (body.listings.slice(0, 500) as Partial<ChangedListing>[])
      .filter((l) => isUuid(l?.id))
      .map((l) => ({ id: l.id!, perfume_name: typeof l.perfume_name === 'string' ? l.perfume_name : null }))
    await refreshSellerPages(db, user.id, listings)
  }
  return NextResponse.json({ ok: true })
}
