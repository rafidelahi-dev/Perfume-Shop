import { describe, expect, it } from 'vitest'
import { profile, warmth } from '@/lib/compareProfile'
import type { FinderPerfume } from '@/lib/finder'

const make = (top: string[], accords: string[] = []) => ({ top, heart: [], base: [], accords }) as unknown as FinderPerfume

describe('compare profile', () => {
  it('leans a citrus scent to hot days and a vanilla one to winter', () => {
    const fresh = profile(make(['bergamot', 'lemon'], ['citrus']))!
    const heavy = profile(make(['vanilla', 'tobacco'], ['warm spicy']))!
    expect(warmth(fresh)).toBeLessThan(0.3)
    expect(warmth(heavy)).toBeGreaterThan(0.7)
  })
  it('does not read orange blossom as citrus, and knows nothing from nothing', () => {
    expect(profile(make(['orange blossom']))![0]).toBe(0)
    expect(profile(make([]))).toBeNull()
  })
})
