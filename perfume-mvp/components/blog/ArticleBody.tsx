'use client'

import { useRouter } from 'next/navigation'
import type { MouseEvent, PointerEvent } from 'react'

/** Same-site page a click inside the article should open without a full reload, or null to leave it to the browser. */
function internalPath(e: { target: EventTarget }): string | null {
  const a = (e.target as Element).closest?.('a')
  if (!a || !a.href || a.hasAttribute('download') || (a.target && a.target !== '_self')) return null
  const url = new URL(a.href)
  if (url.origin !== window.location.origin) return null
  // Same-page jumps, API routes and files stay native.
  if (url.pathname === window.location.pathname || url.pathname.startsWith('/api/') || /\.\w+$/.test(url.pathname)) return null
  return url.pathname + url.search + url.hash
}

/** Article HTML comes from the editor as plain links; this gives them the same instant navigation as <Link>. */
export default function ArticleBody({ html, className }: { html: string; className: string }) {
  const router = useRouter()

  function onClick(e: MouseEvent) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    const path = internalPath(e)
    if (!path) return
    e.preventDefault()
    router.push(path)
  }

  function onPointerOver(e: PointerEvent) {
    const path = internalPath(e)
    if (path) router.prefetch(path)
  }

  return <div className={className} onClick={onClick} onPointerOver={onPointerOver} dangerouslySetInnerHTML={{ __html: html }} />
}
