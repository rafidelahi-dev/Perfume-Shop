import { describe, expect, it } from 'vitest'
import { renderToHTMLString } from '@tiptap/static-renderer/pm/html-string'
import StarterKit from '@tiptap/starter-kit'
import Image from '@tiptap/extension-image'
import TiptapLink from '@tiptap/extension-link'
import { Table, TableRow, TableHeader, TableCell } from '@tiptap/extension-table'
import { mdToTiptap, splitDraft } from '@/lib/mdToTiptap.mjs'

const md = `## Key takeaways
- **Liquid Brun** lasts all day in winter
- See [our guide](/blog/x)

Intro line one
continues here with *feeling*.

| Perfume | Price |
|---|---|
| Asad Bourbon | ৳3,200 |

![bottle](https://x/y.png)
> A quote
1. first
2. second
---
`

describe('mdToTiptap', () => {
  it('renders through the same Tiptap renderer the blog uses', () => {
    const html = renderToHTMLString({
      content: mdToTiptap(md) as any,
      extensions: [StarterKit, Image, TiptapLink, Table, TableRow, TableHeader, TableCell],
    })
    expect(html).toContain('<h2>Key takeaways</h2>')
    expect(html).toContain('<strong>Liquid Brun</strong>')
    expect(html).toContain('href="/blog/x"')
    expect(html).toContain('Intro line one continues here with <em>feeling</em>.')
    expect(html).toMatch(/<th[^>]*>.*Perfume/)
    expect(html).toContain('৳3,200')
    expect(html).toContain('<img src="https://x/y.png" alt="bottle"')
    expect(html).toContain('<blockquote>')
    expect(html).toMatch(/<ol[ >]/)
    expect(html.slice(-80)).toContain('<hr')
  })
  it('splits JSON front matter', () => {
    expect(splitDraft('---\n{"title":"T"}\n---\nbody').meta.title).toBe('T')
  })
})
