'use client'

import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

type Person = { id: string; name: string; email: string; reason: string }

export default function RemindersPage() {
  const qc = useQueryClient()
  const [done, setDone] = useState<string | null>(null)
  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin', 'seller-reminders'],
    queryFn: async (): Promise<Person[]> => {
      const r = await fetch('/api/admin/seller-reminders')
      if (!r.ok) throw new Error('Could not load')
      return (await r.json()).people
    },
  })
  const send = useMutation({
    mutationFn: async (ids?: string[]) => {
      const r = await fetch('/api/admin/seller-reminders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids }) })
      const j = await r.json()
      if (!r.ok) throw new Error(j.error ?? 'Could not send')
      return j as { sent: number; candidates: number }
    },
    onSuccess: (j) => {
      setDone(j.sent === 0 ? 'Nothing was sent. Check the email service is set up.' : `Sent ${j.sent} ${j.sent === 1 ? 'email' : 'emails'}.`)
      qc.invalidateQueries({ queryKey: ['admin', 'seller-reminders'] })
    },
    onError: (e) => setDone(e instanceof Error ? e.message : 'Could not send.'),
  })
  const people = data ?? []

  return (
    <div className="max-w-5xl">
      <h1 className="text-2xl font-bold text-gray-900">Seller reminders</h1>
      <p className="mt-2 text-sm text-gray-600">
        A friendly email to sellers who got stuck: they signed up but never posted, left drafts unfinished, or haven&apos;t
        posted for 2 weeks. Nobody is emailed until you press the button. Each person gets at most one email every 14
        days, and people who unsubscribed are skipped.
      </p>

      <div className="mt-6 rounded-2xl border border-gray-200 bg-white p-5">
        {isLoading && <p className="text-sm text-gray-500">Checking who needs a reminder…</p>}
        {isError && <p className="text-sm text-red-600">Could not load the list. Try refreshing.</p>}
        {!isLoading && !isError && people.length === 0 && <p className="text-sm text-gray-600">Nobody needs a reminder right now.</p>}
        {people.length > 0 && (
          <>
            <p className="font-semibold">{people.length} {people.length === 1 ? 'person' : 'people'} would get an email:</p>
            <div className="mt-3 overflow-x-auto rounded-xl border border-gray-200">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                  <tr><th className="p-3">Name</th><th className="p-3">Email</th><th className="p-3">Why</th><th className="p-3 text-right">Send</th></tr>
                </thead>
                <tbody className="divide-y">
                  {people.map((p) => (
                    <tr key={p.id}>
                      <td className="p-3 font-medium">{p.name}</td>
                      <td className="p-3 text-gray-600">{p.email || '—'}</td>
                      <td className="p-3 text-gray-500">{p.reason}</td>
                      <td className="p-3 text-right">
                        <button
                          type="button"
                          disabled={send.isPending || !p.email}
                          onClick={() => window.confirm(`Send an email to ${p.name} (${p.email}) now?`) && send.mutate([p.id])}
                          className="min-h-[36px] whitespace-nowrap rounded-lg border border-gray-300 px-3 text-xs font-medium text-gray-800 hover:bg-gray-50 disabled:opacity-60"
                        >
                          Send to {p.name.split(' ')[0]}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button
              type="button"
              disabled={send.isPending}
              onClick={() => window.confirm(`Send an email to ALL ${people.length} ${people.length === 1 ? 'person' : 'people'} now?`) && send.mutate(undefined)}
              className="mt-5 min-h-[44px] rounded-xl bg-gray-900 px-5 text-sm font-medium text-white disabled:opacity-60"
            >
              {send.isPending ? 'Sending…' : `Send all ${people.length}`}
            </button>
          </>
        )}
        {done && <p className="mt-4 rounded-lg bg-gray-100 p-3 text-sm">{done}</p>}
      </div>
    </div>
  )
}
