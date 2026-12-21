import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/adminAuth'
import { sendContactReminder } from '@/lib/sellerNudgeRun'

// Superadmin: email one seller asking them to add phone / WhatsApp / Facebook.
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { response } = await requireAdmin()
  if (response) return response

  const { id } = await params
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: 'Invalid id' }, { status: 400 })

  const r = await sendContactReminder(id)
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status })
  return NextResponse.json({ ok: true })
}
