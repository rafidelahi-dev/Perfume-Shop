'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import dynamic from 'next/dynamic'
import { useAdminBlogCategories, useAdminBlogTags, useDashboardUpdateBlogPost, type BlogPost } from '@/lib/queries/blog'
import CoverImageUpload from '@/components/blog/CoverImageUpload'
import SeoFields from '@/components/blog/SeoFields'
import PostExtras from '@/components/blog/PostExtras'
import type { FaqItem } from '@/lib/blogPostExtras'
import BlogStatusBadge from '@/components/blog/BlogStatusBadge'

const BlogEditor = dynamic(() => import('@/components/blog/BlogEditor'), { ssr: false })

type Params = { params: Promise<{ id: string }> }

export default function DashboardEditBlogPage({ params }: Params) {
  const router = useRouter()
  const [id, setId] = useState<string>('')
  const [post, setPost] = useState<BlogPost | null>(null)
  const [loading, setLoading] = useState(true)

  const updateMutation = useDashboardUpdateBlogPost()
  const { data: categories = [] } = useAdminBlogCategories()
  const { data: tags = [] } = useAdminBlogTags()

  const [title, setTitle] = useState('')
  const [slug, setSlug] = useState('')
  const [excerpt, setExcerpt] = useState('')
  const [metaTitle, setMetaTitle] = useState('')
  const [metaDescription, setMetaDescription] = useState('')
  const [faq, setFaq] = useState<FaqItem[]>([])
  const [fragranceSlugs, setFragranceSlugs] = useState<string[]>([])
  const [internalNotes, setInternalNotes] = useState('')
  const [content, setContent] = useState<Record<string, unknown>>({})
  const [coverUrl, setCoverUrl] = useState<string | null>(null)
  const [selectedCats, setSelectedCats] = useState<string[]>([])
  const [selectedTags, setSelectedTags] = useState<string[]>([])

  useEffect(() => {
    params.then(({ id }) => {
      setId(id)
      fetch(`/api/dashboard/blog/${id}`)
        .then((r) => r.json())
        .then((data: BlogPost) => {
          setPost(data)
          setTitle(data.title)
          setSlug(data.slug)
          setExcerpt(data.excerpt)
          setMetaTitle(data.meta_title ?? '')
          setMetaDescription(data.meta_description ?? '')
          setFaq(data.faq ?? [])
          setFragranceSlugs(data.fragrance_slugs ?? [])
          setInternalNotes(data.internal_notes ?? '')
          setContent(data.content)
          setCoverUrl(data.cover_image_url)
          setSelectedCats(
            (data as any).blog_post_categories?.map((c: any) => c.blog_categories?.id).filter(Boolean) ?? []
          )
          setSelectedTags(
            (data as any).blog_post_tags?.map((t: any) => t.blog_tags?.id).filter(Boolean) ?? []
          )
          setLoading(false)
        })
    })
  }, [params])

  function toggleCat(cid: string) {
    setSelectedCats((prev) => prev.includes(cid) ? prev.filter((x) => x !== cid) : [...prev, cid])
  }
  function toggleTag(tid: string) {
    setSelectedTags((prev) => prev.includes(tid) ? prev.filter((x) => x !== tid) : [...prev, tid])
  }

  async function save(action?: string) {
    await updateMutation.mutateAsync({
      id, title, slug, excerpt, content,
      meta_title: metaTitle,
      meta_description: metaDescription,
      faq,
      fragrance_slugs: fragranceSlugs,
      internal_notes: internalNotes,
      cover_image_url: coverUrl,
      category_ids: selectedCats,
      tag_ids: selectedTags,
      ...(action ? { action } : {}),
    })
    router.push('/dashboard/blog')
  }

  if (loading) return <div className="text-center py-20 text-gray-400">Loading…</div>
  if (!post) return <div className="text-center py-20 text-red-500">Post not found or not editable.</div>

  const canEdit = ['draft', 'rejected'].includes(post.status)

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-bold text-gray-900">Edit Article</h1>
          <BlogStatusBadge status={post.status} />
        </div>
        {canEdit && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => save()}
              disabled={updateMutation.isPending}
              className="bg-gray-900 text-white px-5 py-2 rounded-lg text-sm font-semibold hover:bg-gray-700 disabled:opacity-60"
            >
              {updateMutation.isPending ? 'Saving…' : 'Save Draft'}
            </button>
            <button
              onClick={() => save('submit')}
              disabled={updateMutation.isPending}
              className="bg-amber-500 text-white px-5 py-2 rounded-lg text-sm font-semibold hover:bg-amber-600 disabled:opacity-60"
            >
              Submit for Review
            </button>
          </div>
        )}
      </div>

      {post.status === 'rejected' && post.rejection_note && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-800">
          <strong>Rejection note:</strong> {post.rejection_note}
        </div>
      )}

      {!canEdit && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-amber-800">
          This post is under review and cannot be edited.
        </div>
      )}

      <fieldset disabled={!canEdit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Title</label>
          <input value={title} onChange={(e) => setTitle(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-400 disabled:bg-gray-50" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Slug</label>
          <input value={slug} onChange={(e) => setSlug(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-gray-400 disabled:bg-gray-50" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Excerpt</label>
          <textarea rows={2} value={excerpt} onChange={(e) => setExcerpt(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-400 resize-none disabled:bg-gray-50" />
        </div>

        <SeoFields title={title} slug={slug} excerpt={excerpt} metaTitle={metaTitle} metaDescription={metaDescription} onMetaTitleChange={setMetaTitle} onMetaDescriptionChange={setMetaDescription} />


        <CoverImageUpload value={coverUrl} onChange={setCoverUrl} postId={id} />

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Content</label>
          <BlogEditor content={content} onChange={setContent} postId={id} />
        </div>

        <PostExtras faq={faq} onFaqChange={setFaq} fragranceSlugs={fragranceSlugs} onFragranceSlugsChange={setFragranceSlugs} internalNotes={internalNotes} onInternalNotesChange={setInternalNotes} />

        {categories.length > 0 && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Categories</label>
            <div className="flex flex-wrap gap-2">
              {categories.map((c) => (
                <button key={c.id} type="button" onClick={() => toggleCat(c.id)}
                  className={`px-3 py-1 rounded-full text-sm border transition-colors ${selectedCats.includes(c.id) ? 'bg-gray-900 text-white border-gray-900' : 'border-gray-300 text-gray-600'}`}>
                  {c.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {tags.length > 0 && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Tags</label>
            <div className="flex flex-wrap gap-2">
              {tags.map((t) => (
                <button key={t.id} type="button" onClick={() => toggleTag(t.id)}
                  className={`px-3 py-1 rounded-full text-sm border transition-colors ${selectedTags.includes(t.id) ? 'bg-gray-800 text-white border-gray-800' : 'border-gray-300 text-gray-600'}`}>
                  #{t.name}
                </button>
              ))}
            </div>
          </div>
        )}
      </fieldset>
    </div>
  )
}
