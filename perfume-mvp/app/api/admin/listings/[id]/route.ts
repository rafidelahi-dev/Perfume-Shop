import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabaseAdmin'
import { requireAdmin } from '@/lib/adminAuth'
import { refreshSellerPages } from '@/lib/refreshPages'

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { response } = await requireAdmin()
  if (response) return response

  const { id } = await params
  let body: { action: 'flag' | 'unflag'; reason?: string }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }
  const { action, reason } = body
  const supabase = createAdminClient()

  const validActions = ['flag', 'unflag'] as const
  if (!validActions.includes(action)) {
    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
  }

  const update =
    action === 'flag'
      ? { is_flagged: true, flag_reason: reason ?? null, flagged_at: new Date().toISOString() }
      : { is_flagged: false, flag_reason: null, flagged_at: null }

  const { data, error } = await supabase.from('listings').update(update).eq('id', id).select('id, perfume_name, user_id').maybeSingle()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  if (data) await refreshSellerPages(supabase, data.user_id, [data])
  return NextResponse.json({ ok: true })
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { response } = await requireAdmin()
  if (response) return response

  const { id } = await params
  const supabase = createAdminClient()
  const { data, error } = await supabase.from('listings').delete().eq('id', id).select('id, perfume_name, user_id').maybeSingle()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  if (data) await refreshSellerPages(supabase, data.user_id, [data])
  return NextResponse.json({ ok: true })
}
