'use client'

import { useSearchParams } from 'next/navigation'
import BlogListView, { type BlogListProps } from './BlogListView'

/** Filters in the browser, so /blog is one prebuilt page and switching category needs no request. */
export default function BlogList(props: BlogListProps) {
  const params = useSearchParams()
  return <BlogListView {...props} category={params.get('category') ?? undefined} tag={params.get('tag') ?? undefined} />
}
