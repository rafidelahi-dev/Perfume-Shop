import { describe, expect, it, vi } from 'vitest'

vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://db.test')
const { toShelfItem } = await import('@/lib/shelf')

const row = (o: object) => ({ id: '1', brand: 'Rasasi', name: 'Hawas', images: [], perfumes: { slug: 'hawas', images: ['https://db.test/storage/a.webp'] }, ...o })

describe('shelf', () => {
  it('uses our picture unless the owner uploaded one', () => {
    expect(toShelfItem(row({}))).toMatchObject({ image: 'https://db.test/storage/a.webp', ownPhoto: false, slug: 'hawas' })
    expect(toShelfItem(row({ images: ['https://db.test/storage/mine.jpg'] }))).toMatchObject({ image: 'https://db.test/storage/mine.jpg', ownPhoto: true })
  })
  it('never shows a picture from outside our storage, or links to a hidden perfume', () => {
    expect(toShelfItem(row({ images: ['https://evil.test/x.jpg'], perfumes: null }))).toMatchObject({ image: null, slug: null })
    expect(toShelfItem(row({ perfumes: { slug: 'hawas', images: ['https://db.test/storage/a.webp'], is_hidden: true } }))).toMatchObject({ image: null, slug: null })
  })
})
