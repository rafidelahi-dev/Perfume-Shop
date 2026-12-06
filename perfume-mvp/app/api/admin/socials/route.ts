import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { createAdminClient } from '@/lib/supabaseAdmin'
import { requireAdmin } from '@/lib/adminAuth'

const PLATFORMS = ['facebook', 'instagram', 'youtube', 'tiktok', 'threads', 'x']

export async function GET() {
  const { response } = await requireAdmin()
  if (response) return response
  const { data, error } = await createAdminClient().from('site_socials').select('platform, url')
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}

// Body: { platform, url }. Empty url removes the link from the footer.
export async function PUT(req: NextRequest) {
  const { response } = await requireAdmin()
  if (response) return response

  const body = await req.json().catch(() => null)
  const platform = body?.platform
  const url = typeof body?.url === 'string' ? body.url.trim() : ''
  if (!PLATFORMS.includes(platform)) return NextResponse.json({ error: 'Unknown platform' }, { status: 400 })

  const db = createAdminClient()
  if (!url) {
    const { error } = await db.from('site_socials').delete().eq('platform', platform)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  } else {
    let ok = false
    try { ok = new URL(url).protocol === 'https:' } catch {}
    if (!ok || url.length > 300) return NextResponse.json({ error: 'Enter a full link starting with https://' }, { status: 400 })
    const { error } = await db.from('site_socials').upsert({ platform, url, updated_at: new Date().toISOString() })
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  }
  revalidatePath('/', 'layout')
  return NextResponse.json({ ok: true })
}
