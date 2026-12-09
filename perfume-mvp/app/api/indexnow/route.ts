import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

// IndexNow tells Bing/Yandex/etc. about a new listing URL right away.
// Google ignores IndexNow; it still relies on the sitemap.
const HOST = 'www.cloudperfumebd.com'
const KEY = '401c79770d5e7d58ab992dc4e51474cf' // must match public/<KEY>.txt
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function POST(req: Request) {
  const { id } = (await req.json().catch(() => ({}))) as { id?: string }
  if (!id || !UUID.test(id)) return NextResponse.json({ ok: false }, { status: 400 })

  // Only ever submit URLs of real, public listings: the caller cannot choose a URL.
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!)
  const { data } = await db
    .from('listings')
    .select('id, profiles!inner(username)')
    .eq('id', id)
    .eq('is_hidden', false)
    .maybeSingle()
  const username = (data?.profiles as unknown as { username: string | null } | null)?.username
  if (!username) return NextResponse.json({ ok: false }, { status: 404 })

  const urlList = [`https://${HOST}/perfumes/${username}/${id}`, `https://${HOST}/perfumes/${username}`]
  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList }),
  }).catch(() => null)

  return NextResponse.json({ ok: !!res && res.status < 300 })
}
