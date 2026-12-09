'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { logEvent } from '@/lib/analytics'

/** Logs one first-party page_view per route change (feeds the superadmin live view). */
export default function PageViewTracker() {
  const pathname = usePathname()
  useEffect(() => { logEvent('page_view') }, [pathname])
  return null
}
