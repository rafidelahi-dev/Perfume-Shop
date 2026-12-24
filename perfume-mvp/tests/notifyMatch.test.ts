import { describe, expect, it } from 'vitest'
import { alertFits, guestEmail, matchListings, type NotifyListing } from '@/lib/notifyMatch'

const perfumes = [{ id: 'hawas', brand: 'Rasasi', name: 'Hawas' }, { id: 'viper', brand: 'Rasasi', name: 'Hawas Viper' }]
const l = (o: Partial<NotifyListing>): NotifyListing => ({ id: 'l1', user_id: 'seller', brand: 'Rasasi', perfume_name: 'Hawas Viper', type: 'intact', decant_options: null, created_at: '2026-12-02', ...o })
const ask = (o = {}) => ({ user_id: 'buyer', perfume_id: 'viper', request_type: 'notify', ...o })

describe('who gets told about a listing', () => {
  it('tells only for that exact perfume', () => {
    const m = matchListings(perfumes, [l({})])
    expect(m.sureFor(ask())).toHaveLength(1)
    expect(m.sureFor(ask({ perfume_id: 'hawas' }))).toHaveLength(0)
  })
  it('never tells people about their own listing', () => {
    expect(matchListings(perfumes, [l({})]).sureFor(ask({ user_id: 'seller' }))).toHaveLength(0)
  })
  it('decant requests wait for a decant', () => {
    const r = ask({ request_type: 'decant' })
    expect(matchListings(perfumes, [l({})]).sureFor(r)).toHaveLength(0)
    expect(matchListings(perfumes, [l({ type: 'decant' })]).sureFor(r)).toHaveLength(1)
  })
  it('an odd spelling is only offered to the admin', () => {
    const m = matchListings(perfumes, [l({ brand: 'rasasii', perfume_name: 'Hawas Viper | EDP' })])
    expect(m.sureFor(ask())).toHaveLength(0)
    expect(m.possibleFor(ask())).toHaveLength(1)
  })
  it('guests can be matched, and only a real looking email is accepted', () => {
    expect(matchListings(perfumes, [l({})]).sureFor(ask({ user_id: null }))).toHaveLength(1)
    expect(guestEmail('  Me.Too+x@Gmail.com ')).toBe('me.too+x@gmail.com')
    for (const bad of ['', '01712345678', 'a@b', 'a@b.com,c@d.com', 'a b@c.com', '"x"<a@b.com>', 'a@b.com\nbcc:x@y.com', null, 5]) expect(guestEmail(bad)).toBeNull()
  })
  it('saved searches need every word and a newer post', () => {
    const a = { user_id: 'buyer', query: 'hawas viper', created_at: '2026-12-01' }
    expect(alertFits(a, l({}))).toBe(true)
    expect(alertFits(a, l({ perfume_name: 'Hawas' }))).toBe(false)
    expect(alertFits({ ...a, created_at: '2026-12-03' }, l({}))).toBe(false)
  })
})
