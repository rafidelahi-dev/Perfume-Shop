import { describe, expect, it } from 'vitest'
import { isBot } from '@/lib/botFilter'

const chrome = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36'
const scraper = { ua: chrome, country: 'SG', referrer: null, path: '/fragrances' }

describe('isBot', () => {
  it('flags the Singapore catalogue scraper, honest bots and empty user agents', () => {
    expect(isBot(scraper)).toBe(true)
    expect(isBot({ ...scraper, country: 'BD', ua: 'Googlebot/2.1' })).toBe(true)
    expect(isBot({ ...scraper, country: 'BD', ua: '' })).toBe(true)
  })

  it('keeps people who differ from the scraper pattern', () => {
    expect(isBot({ ...scraper, country: 'BD' })).toBe(false)
    expect(isBot({ ...scraper, referrer: 'www.google.com' })).toBe(false)
    expect(isBot({ ...scraper, path: '/' })).toBe(false)
    expect(isBot({ ...scraper, ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) Safari/604.1' })).toBe(false)
  })
})
