import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import Link from 'next/link'
import { requireAdmin } from '@/lib/adminAuth'
import { createAdminClient } from '@/lib/supabaseAdmin'
import BlogArticle, { ARTICLE_SELECT } from '@/components/blog/BlogArticle'
import BlogStatusBadge from '@/components/blog/BlogStatusBadge'

// Admin-only, never cached or indexed: shows any post (draft or not) exactly as visitors see it.
export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Post preview', robots: { index: false, follow: false } }

type Props = { params: Promise<{ id: string }> }

export default async function BlogPreviewPage({ params }: Props) {
  const { response } = await requireAdmin()
  if (response) notFound()

  const { id } = await params
  const admin = createAdminClient()
  const { data: post } = await admin
    .from('blog_posts')
    .select(`${ARTICLE_SELECT}, status`)
    .eq('id', id)
    .single()

  if (!post) notFound()

  return (
    <>
      <BlogArticle post={post} supabase={admin} preview />
      <div className="fixed inset-x-0 bottom-0 z-[100] flex items-center justify-between gap-3 border-t border-gray-700 bg-[#1a1a1a] px-4 py-3 text-sm text-white">
        <div className="flex items-center gap-3">
          <span className="font-semibold">Preview</span>
          <BlogStatusBadge status={(post as any).status} />
        </div>
        <div className="flex items-center gap-2">
          <Link href="/superadmin/blog" className="rounded-lg border border-gray-600 px-3 py-1.5 hover:bg-gray-800">
            Back to posts
          </Link>
          <Link href={`/superadmin/blog/${id}/edit`} className="rounded-lg bg-[#d4af37] px-3 py-1.5 font-semibold text-[#1a1a1a] hover:bg-[#c4a030]">
            Edit
          </Link>
        </div>
      </div>
    </>
  )
}
