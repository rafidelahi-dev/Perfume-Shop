import 'server-only'
import { revalidatePath } from 'next/cache'
import type { SupabaseClient } from '@supabase/supabase-js'
import { fetchAllRows } from './fetchAllRows'
import { slugsForListingNames } from './listingMatch'

// Public pages are prebuilt and cached. These drop the cached copy right after a change,
// so visitors get instant pages without old prices. A failure here only means the page
// waits for its normal `revalidate` window, so nothing below throws.

export type ChangedListing = { id: string; perfume_name: string | null }

function refresh(paths: Iterable<string>) {
  for (const p of new Set(paths)) revalidatePath(p)
}

/** Seller profile, every listing of theirs, the list pages, and the fragrance pages showing `changed`. */
export async function refreshSellerPages(db: SupabaseClient, userId: string, changed: ChangedListing[] | 'all' = []) {
  try {
    const [{ data: profile }, { data: own }] = await Promise.all([
      db.from('profiles').select('username').eq('id', userId).maybeSingle(),
      db.from('listings').select('id, perfume_name').eq('user_id', userId),
    ])
    if (!profile?.username) return
    const mine = (own ?? []) as ChangedListing[]
    const touched = changed === 'all' ? mine : changed
    const seller = `/perfumes/${profile.username}`
    const paths = ['/', '/perfumes', '/partials', seller, ...[...mine, ...touched].map((l) => `${seller}/${l.id}`)]
    const names = touched.map((l) => l.perfume_name ?? '').filter(Boolean)
    if (names.length) {
      const perfumes = await fetchAllRows<{ slug: string; name: string; search_terms: string[] | null }>((from, to) =>
        db.from('perfumes').select('slug, name, search_terms').order('slug').range(from, to)
      )
      paths.push(...slugsForListingNames(perfumes, names).map((s) => `/fragrance/${s}`))
    }
    refresh(paths)
  } catch (e) {
    console.error('[refreshPages] seller:', e)
  }
}

export async function refreshPerfumePage(db: SupabaseClient, perfumeId: string) {
  const { data, error } = await db.from('perfumes').select('slug').eq('id', perfumeId).maybeSingle()
  if (error) console.error('[refreshPages] perfume:', error.message)
  if (data?.slug) revalidatePath(`/fragrance/${data.slug}`)
}

export function refreshBlogPages(...slugs: (string | null | undefined)[]) {
  refresh(['/', '/blog', ...slugs.filter(Boolean).map((s) => `/blog/${s}`)])
}
