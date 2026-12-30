import { describe, expect, it } from 'vitest'
import { compareSlugs } from '@/lib/compare'

describe('compareSlugs', () => {
  it('keeps up to four tidy, different slugs from a link', () => {
    expect(compareSlugs('a,b,,a,B!,c,d,e')).toEqual(['a', 'b', 'c', 'd'])
    expect(compareSlugs(undefined)).toEqual([])
    expect(compareSlugs(['a', 'b'])).toEqual([])
  })
})
