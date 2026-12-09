import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabaseAdmin'
import { rateLimit, clientIp, tooManyRequests } from '@/lib/rateLimit'

// Public, fire-and-forget first-party event log for the superadmin dashboard.
// Input is strictly shaped; nothing personal is accepted or stored.
export async function POST(req: NextRequest) {
  if (!(await rateLimit(`events:${clientIp(req)}`, 120, 60 * 1000))) return tooManyRequests()

  const body = await req.json().catch(() => null)
  const { event, path, sid, meta } = body ?? {}

  if (typeof event !== 'string' || !/^[a-z0-9_]{2,40}$/.test(event)) {
    return NextResponse.json({ error: 'bad event' }, { status: 400 })
  }
  if (typeof path !== 'string' || !path.startsWith('/') || path.length > 200) {
    return NextResponse.json({ error: 'bad path' }, { status: 400 })
  }
  if (typeof sid !== 'string' || !/^[a-z0-9]{6,32}$/.test(sid)) {
    return NextResponse.json({ error: 'bad sid' }, { status: 400 })
  }
  // Keep meta tiny and flat: scalar values only.
  let cleanMeta: Record<string, string | number | boolean> | null = null
  if (meta && typeof meta === 'object' && !Array.isArray(meta)) {
    cleanMeta = {}
    for (const [k, v] of Object.entries(meta).slice(0, 8)) {
      if (/^[a-z0-9_]{1,30}$/.test(k) && ['string', 'number', 'boolean'].includes(typeof v)) {
        cleanMeta[k] = typeof v === 'string' ? v.slice(0, 80) : (v as number | boolean)
      }
    }
  }

  const { error } = await createAdminClient()
    .from('site_events')
    .insert({ event, path, session_id: sid, meta: cleanMeta })
  if (error) return NextResponse.json({ error: 'failed' }, { status: 500 })
  return NextResponse.json({ ok: true })
}
