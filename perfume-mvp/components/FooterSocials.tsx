'use client'

import { useEffect, useState } from 'react'
import { Mail } from 'lucide-react'
import { supabase } from '@/lib/supabaseClient'
import { SOCIAL_PLATFORMS, type SocialRow } from '@/lib/socials'
import { SUPPORT_EMAIL } from '@/lib/site'

const cls = 'w-10 h-10 rounded-full bg-white/5 flex items-center justify-center hover:bg-[#d4af37] hover:text-[#111] transition-all duration-300'

// Footer is also rendered inside client pages, so links are fetched client-side (public read table).
export default function FooterSocials() {
  const [rows, setRows] = useState<SocialRow[]>([])
  useEffect(() => {
    supabase.from('site_socials').select('platform, url').then(({ data }) => setRows(data ?? []))
  }, [])
  const byKey = Object.fromEntries(rows.map((r) => [r.platform, r.url]))
  return (
    <div className="flex flex-wrap gap-3">
      {SOCIAL_PLATFORMS.filter((p) => byKey[p.key]).map(({ key, label, Icon }) => (
        <a key={key} href={byKey[key]} target="_blank" rel="noopener noreferrer" aria-label={label} className={cls}><Icon size={18} /></a>
      ))}
      <a href={`mailto:${SUPPORT_EMAIL}`} aria-label="Email" className={cls}><Mail size={18} /></a>
    </div>
  )
}
