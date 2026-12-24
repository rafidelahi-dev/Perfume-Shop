'use client'

import { useSyncExternalStore } from 'react'
import { accordBn } from '@/lib/accordsBn'

export type Lang = 'en' | 'bn'

const KEY = 'lang'
const listeners = new Set<() => void>()

function read(): Lang {
  try {
    return localStorage.getItem(KEY) === 'bn' ? 'bn' : 'en'
  } catch {
    return 'en'
  }
}

export function setLang(lang: Lang) {
  try {
    localStorage.setItem(KEY, lang)
  } catch {
    // storage blocked: the choice just won't persist
  }
  listeners.forEach((l) => l())
}

function subscribe(cb: () => void) {
  listeners.add(cb)
  window.addEventListener('storage', cb)
  return () => {
    listeners.delete(cb)
    window.removeEventListener('storage', cb)
  }
}

// Server and first client render are always English (pages stay ISR-cacheable);
// the stored choice applies right after hydration.
export function useLang(): Lang {
  return useSyncExternalStore(subscribe, read, () => 'en')
}

/** Inline text that switches with the language toggle; usable from server components. */
export function L({ en, bn }: { en: string; bn: string }) {
  return <>{useLang() === 'bn' ? bn : en}</>
}

/** Accord list that follows the toggle. */
export function Accords({ names, sep = ' · ' }: { names: string[]; sep?: string }) {
  const lang = useLang()
  return <>{(lang === 'bn' ? names.map(accordBn) : names).join(sep)}</>
}

export function LangToggle({ className = '' }: { className?: string }) {
  const lang = useLang()
  const opt = (value: Lang, label: string) => (
    <button
      type="button"
      onClick={() => setLang(value)}
      aria-pressed={lang === value}
      className={`rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
        lang === value ? 'bg-[#1a1a1a] text-[#f8f7f3]' : 'text-[#1a1a1a]/70 hover:text-[#1a1a1a]'
      }`}
    >
      {label}
    </button>
  )
  return (
    <div role="group" aria-label="Language" className={`inline-flex rounded-full border border-black/10 p-0.5 ${className}`}>
      {opt('bn', 'বাংলা')}
      {opt('en', 'EN')}
    </div>
  )
}
