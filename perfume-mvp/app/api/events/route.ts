import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabaseAdmin'
import { rateLimit, clientIp, tooManyRequests } from '@/lib/rateLimit'

// Edge runtime: not billed as Node Active CPU, which is what this high-volume endpoint was burning.
export const runtime = 'edge'

async function sha16(s: string) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))
  return Array.from(new Uint8Array(d)).map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 16)
}

// shortcut: UA sniffing only catches honest bots, upgrade to a bot-detection service if spoofed UAs dominate.
const BOT_RE = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|curl|wget|python|node-fetch|axios|go-http|java\/|okhttp|monitor|uptime|scan|phantom/i

// Public, fire-and-forget first-party event log for the superadmin dashboard.
// Input is strictly shaped; nothing personal is accepted or stored.
export async function POST(req: NextRequest) {
  if (!(await rateLimit(`events:${clientIp(req)}`, 120, 60 * 1000))) return tooManyRequests()

  const body = await req.json().catch(() => null)
  const { event, path, sid, meta, ref } = body ?? {}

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

  // Visitor context so the dashboard can tell people from bots. The raw IP is never stored, only a salted hash.
  const ua = (req.headers.get('user-agent') ?? '').slice(0, 200)
  const ipHash = await sha16(`${process.env.SUPABASE_SERVICE_ROLE_KEY ?? ''}${clientIp(req)}`)
  let referrer: string | null = null
  if (typeof ref === 'string' && ref) { try { referrer = new URL(ref).hostname.slice(0, 80) } catch { /* ignore bad referrer */ } }

  const { error } = await createAdminClient()
    .from('site_events')
    .insert({
      event, path, session_id: sid, meta: cleanMeta,
      ip_hash: ipHash, ua, referrer,
      country: req.headers.get('x-vercel-ip-country')?.slice(0, 2) ?? null,
      is_bot: !ua || BOT_RE.test(ua),
    })
  if (error) return NextResponse.json({ error: 'failed' }, { status: 500 })
  return NextResponse.json({ ok: true })
}
