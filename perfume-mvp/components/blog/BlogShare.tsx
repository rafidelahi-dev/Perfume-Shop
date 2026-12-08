'use client'

import { useState } from 'react'
import { Facebook, Link2, MessageCircle } from 'lucide-react'
import { track } from '@/lib/analytics'

export default function BlogShare({ url, title, slug }: { url: string; title: string; slug: string }) {
  const [copied, setCopied] = useState(false)
  const shared = (method: string) =>
    track('share', { method, content_type: 'blog', item_id: slug }, { name: 'Share', custom: true, params: { method, content_type: 'blog' } })
  const btn =
    'inline-flex h-9 items-center gap-1.5 rounded-full border border-gray-200 bg-white px-3 text-xs font-medium text-gray-700 transition-colors hover:border-[#d4af37]'
  return (
    <div className="flex flex-wrap items-center gap-2">
      <a className={btn} onClick={() => shared('whatsapp')} target="_blank" rel="noreferrer"
        href={`https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}`}>
        <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
      </a>
      <a className={btn} onClick={() => shared('facebook')} target="_blank" rel="noreferrer"
        href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`}>
        <Facebook className="h-3.5 w-3.5" /> Facebook
      </a>
      <button type="button" className={btn}
        onClick={async () => { shared('copy_link'); await navigator.clipboard.writeText(url).catch(() => {}); setCopied(true); setTimeout(() => setCopied(false), 1800) }}>
        <Link2 className="h-3.5 w-3.5" /> {copied ? 'Copied' : 'Copy link'}
      </button>
    </div>
  )
}
