'use client'

import { useId, useState } from 'react'
import { X } from 'lucide-react'
import type { FinderPerfume } from '@/lib/finder'

export const fieldClass =
  'min-h-[44px] w-full rounded-xl border border-black/10 bg-white px-3 text-sm text-[#1a1a1a] outline-none focus:border-[#d4af37] focus:ring-2 focus:ring-[#d4af37]/20'
export const labelClass = 'mb-1.5 block text-xs font-semibold text-gray-600'

/** Type a name, pick one perfume. Works on the finder's already loaded list, so it answers instantly. */
export default function PerfumePicker({ title, placeholder, perfumes, picked, onPick }: {
  title: React.ReactNode
  placeholder: string
  perfumes: FinderPerfume[]
  picked?: FinderPerfume
  onPick: (p: FinderPerfume | null) => void
}) {
  const id = useId()
  const [text, setText] = useState('')
  const words = text.toLowerCase().split(/\s+/).filter(Boolean)
  const hits = words.length
    ? perfumes
        .filter((p) => {
          const full = `${p.brand} ${p.name}`.toLowerCase()
          return words.every((w) => full.includes(w))
        })
        .sort((a, b) => a.name.length - b.name.length)
        .slice(0, 8)
    : []
  const pick = (p: FinderPerfume) => {
    onPick(p)
    setText('')
  }

  if (picked) {
    return (
      <div>
        <p className={labelClass}>{title}</p>
        <button type="button" onClick={() => onPick(null)} className={`${fieldClass} flex items-center justify-between gap-2 text-left`}>
          <span className="truncate">{picked.brand} {picked.name}</span>
          <X className="h-4 w-4 shrink-0" aria-label="Remove" />
        </button>
      </div>
    )
  }
  return (
    <div className="relative">
      <label htmlFor={id} className={labelClass}>{title}</label>
      <input
        id={id}
        value={text}
        placeholder={placeholder}
        autoComplete="off"
        className={fieldClass}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && hits[0]) { e.preventDefault(); pick(hits[0]) }
          if (e.key === 'Escape') setText('')
        }}
      />
      {hits.length > 0 && (
        <ul className="absolute z-20 mt-1 max-h-80 w-full overflow-auto rounded-xl border border-black/10 bg-white py-1 shadow-lg">
          {hits.map((p) => (
            <li key={p.slug}>
              <button type="button" onClick={() => pick(p)} className="min-h-[44px] w-full px-3 py-1 text-left text-sm hover:bg-[#fffaf0]">
                <span className="text-gray-500">{p.brand}</span> {p.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
