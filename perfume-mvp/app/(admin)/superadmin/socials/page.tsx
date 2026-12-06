'use client'

import { useState, type ComponentType } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { SOCIAL_PLATFORMS, type SocialRow } from '@/lib/socials'

function Row({ platform, label, placeholder, Icon, saved }: { platform: string; label: string; placeholder: string; Icon: ComponentType<{ size?: number }>; saved: string }) {
  const qc = useQueryClient()
  const [val, setVal] = useState(saved)
  const [busy, setBusy] = useState(false)
  async function save() {
    setBusy(true)
    const r = await fetch('/api/admin/socials', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ platform, url: val }) })
    setBusy(false)
    if (!r.ok) return toast.error((await r.json().catch(() => null))?.error ?? 'Could not save')
    toast.success(val.trim() ? `${label} saved` : `${label} removed from the footer`)
    qc.invalidateQueries({ queryKey: ['admin', 'socials'] })
  }
  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-2 bg-white border border-gray-200 rounded-xl p-3">
      <div className="flex items-center gap-2 sm:w-40 text-sm font-medium text-gray-800"><Icon size={18} />{label}</div>
      <input value={val} onChange={(e) => setVal(e.target.value)} placeholder={placeholder} inputMode="url"
        className="flex-1 min-w-0 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#d4af37]" />
      <button onClick={save} disabled={busy || val.trim() === saved}
        className="rounded-lg bg-[#1a1a1a] px-4 py-2 text-sm font-medium text-white disabled:opacity-40">{busy ? 'Saving…' : 'Save'}</button>
    </div>
  )
}

export default function SocialsPage() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin', 'socials'],
    queryFn: async (): Promise<SocialRow[]> => {
      const r = await fetch('/api/admin/socials')
      if (!r.ok) throw new Error('Could not load')
      return r.json()
    },
  })
  const saved = Object.fromEntries((data ?? []).map((s) => [s.platform, s.url]))
  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold text-gray-900">Social links</h1>
      <p className="mt-2 text-sm text-gray-600">
        Paste the full link (starting with https://) when you open an account. It appears as an icon in the site footer.
        Clear the box and save to remove it. Email is always shown.
      </p>
      {isLoading && <p className="mt-6 text-sm text-gray-500">Loading…</p>}
      {isError && <p className="mt-6 text-sm text-red-600">Could not load the saved links. Refresh to try again.</p>}
      {data && (
        <div className="mt-6 space-y-3">
          {SOCIAL_PLATFORMS.map((p) => (
            // key includes the saved value so the input resets after a successful save
            <Row key={p.key + (saved[p.key] ?? '')} platform={p.key} label={p.label} placeholder={p.placeholder} Icon={p.Icon} saved={saved[p.key] ?? ''} />
          ))}
        </div>
      )}
    </div>
  )
}
