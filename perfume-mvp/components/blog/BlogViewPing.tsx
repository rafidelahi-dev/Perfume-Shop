'use client'

import { useEffect } from 'react'
import { supabase } from '@/lib/supabaseClient'

/** Counts one view per browser session per post; skips automated browsers. */
export default function BlogViewPing({ slug }: { slug: string }) {
  useEffect(() => {
    const key = `viewed:${slug}`
    if (navigator.webdriver || sessionStorage.getItem(key)) return
    sessionStorage.setItem(key, '1')
    supabase.rpc('increment_blog_view', { p_slug: slug }).then(() => {})
  }, [slug])
  return null
}
