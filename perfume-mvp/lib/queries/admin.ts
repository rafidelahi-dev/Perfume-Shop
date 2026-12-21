import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { qk } from './key'

export type AdminSeller = {
  id: string
  username: string | null
  display_name: string | null
  email: string | null
  contact_number: string | null
  whatsapp_number: string | null
  facebook_link: string | null
  bio: string | null
  location: string | null
  avatar_url: string | null
  status: 'active' | 'flagged' | 'banned'
  flag_reason: string | null
  ban_reason: string | null
  status_updated_at: string | null
  created_at: string
  listing_count: number
  tier_frozen: boolean
}

export type AdminListing = {
  id: string
  perfume_name: string | null
  brand: string | null
  price: number | null
  type: string | null
  created_at: string
  is_flagged: boolean
  flag_reason: string | null
  flagged_at: string | null
  is_hidden: boolean
  user_id: string
  profiles: { display_name: string | null; username: string | null } | null
}

// ─── Sellers ─────────────────────────────────────────────────────────────────

async function fetchAdminSellers(): Promise<AdminSeller[]> {
  const res = await fetch('/api/admin/sellers')
  if (!res.ok) throw new Error('Failed to fetch sellers')
  return res.json()
}

export function useAdminSellers() {
  return useQuery({ queryKey: qk.adminSellers(), queryFn: fetchAdminSellers })
}

type SellerAction = 'flag' | 'ban' | 'unflag' | 'unban'

export function useSellerAction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, action, reason }: { id: string; action: SellerAction; reason?: string }) =>
      fetch(`/api/admin/sellers/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, reason }),
      }).then((r) => { if (!r.ok) throw new Error('Failed') }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.adminSellers() })
      qc.invalidateQueries({ queryKey: qk.adminListings() })
    },
    onError: () => toast.error('Action failed. Please try again.'),
  })
}

export function useContactReminder() {
  return useMutation({
    mutationFn: async (id: string) => {
      const r = await fetch(`/api/admin/sellers/${id}/contact-reminder`, { method: 'POST' })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(j.error || 'Could not send.')
    },
    onSuccess: () => toast.success('Reminder email sent.'),
    onError: (e: Error) => toast.error(e.message),
  })
}

export function useTierFreeze() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, frozen }: { id: string; frozen: boolean }) =>
      fetch(`/api/admin/sellers/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tier_frozen: frozen }),
      }).then((r) => { if (!r.ok) throw new Error('Failed') }),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.adminSellers() }),
    onError: () => toast.error('Action failed. Please try again.'),
  })
}

// ─── Listings ────────────────────────────────────────────────────────────────

async function fetchAdminListings(): Promise<AdminListing[]> {
  const res = await fetch('/api/admin/listings')
  if (!res.ok) throw new Error('Failed to fetch listings')
  return res.json()
}

export function useAdminListings() {
  return useQuery({ queryKey: qk.adminListings(), queryFn: fetchAdminListings })
}

export function useListingAction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, action, reason }: { id: string; action: 'flag' | 'unflag'; reason?: string }) =>
      fetch(`/api/admin/listings/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, reason }),
      }).then((r) => { if (!r.ok) throw new Error('Failed') }),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.adminListings() }),
    onError: () => toast.error('Action failed. Please try again.'),
  })
}

export function useDeleteListing() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      fetch(`/api/admin/listings/${id}`, { method: 'DELETE' })
        .then((r) => { if (!r.ok) throw new Error('Failed') }),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.adminListings() }),
    onError: () => toast.error('Failed to remove listing. Please try again.'),
  })
}

// ─── Reviews ─────────────────────────────────────────────────────────────────

export type AdminReview = {
  id: string
  perfume_name: string
  brand: string
  rating: 1 | 2 | 3 | 4 | 5 | null
  review_text: string | null
  owns_bottle: boolean
  created_at: string
  is_flagged: boolean
  flag_reason: string | null
  flagged_at: string | null
  is_hidden: boolean
  user_id: string
  profiles: { display_name: string | null; username: string | null } | null
}

async function fetchAdminReviews(): Promise<AdminReview[]> {
  const res = await fetch('/api/admin/reviews')
  if (!res.ok) throw new Error('Failed to fetch reviews')
  return res.json()
}

export function useAdminReviews() {
  return useQuery({ queryKey: qk.adminReviews(), queryFn: fetchAdminReviews })
}

export function useReviewAction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, action, reason }: { id: string; action: 'flag' | 'unflag' | 'hide' | 'unhide'; reason?: string }) =>
      fetch(`/api/admin/reviews/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, reason }),
      }).then((r) => { if (!r.ok) throw new Error('Failed') }),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.adminReviews() }),
    onError: () => toast.error('Action failed. Please try again.'),
  })
}

export function useDeleteReview() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      fetch(`/api/admin/reviews/${id}`, { method: 'DELETE' })
        .then((r) => { if (!r.ok) throw new Error('Failed') }),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.adminReviews() }),
    onError: () => toast.error('Failed to remove review. Please try again.'),
  })
}
