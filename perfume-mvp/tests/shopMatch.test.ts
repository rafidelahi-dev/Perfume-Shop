import { describe, expect, it } from 'vitest'
import { buildMatchIndex, matchPerfume, parseSizeMl } from '@/lib/shopMatch'

const p = (brand: string, name: string, gender_lean?: string) => ({ id: `${brand} ${name}`, brand, name, gender_lean })
const index = buildMatchIndex([
  p('Rasasi', 'Hawas', 'masculine'),
  p('Rasasi', 'Hawas Viper'),
  p('Rasasi', 'Hawas for Her'),
  p('Armaf', 'Club de Nuit Untold'),
  p('Armaf', 'Club de Nuit Intense Man'),
  p('Armaf', 'Club de Nuit Woman'),
  p('Afnan', '9pm'),
  p('Azzaro', 'The Most Wanted'),
  p('Azzaro', 'The Most Wanted Parfum'),
  p('YSL', 'Y'),
  p('French Avenue', 'Liquid Brun'),
  p('Bvlgari', 'Man in Black'),
  p('Bvlgari', 'Man'),
  p('Amouage', 'Interlude Man'),
  p('Amouage', 'Interlude Woman'),
])
const hit = (title: string, brand?: string) => {
  const m = matchPerfume(index, title, brand)
  return m && `${m.perfume.name}${m.sure ? '' : '?'}`
}

describe('matchPerfume', () => {
  it('keeps flankers apart', () => {
    expect(hit('Rasasi Hawas Viper EDP 100ML For Men')).toBe('Hawas Viper')
    expect(hit('Rasasi Hawas EDP for Men')).toBe('Hawas')
    expect(hit('Rasasi Hawas Ice EDP for Men')).toBeNull()
    expect(hit('Rasasi Hawas For Her EDP 100ml')).toBe('Hawas for Her')
    expect(hit('Azzaro The Most Wanted Parfum 100ml')).toBe('The Most Wanted Parfum')
  })
  it('reads the seller’s brand field and other brand spellings', () => {
    expect(hit('hawas viper', 'Rasasi ')).toBe('Hawas Viper')
    expect(hit('hawas viper')).toBeNull()
    expect(hit('Yves Saint Laurent Y EDP 100ml')).toBe('Y')
    expect(hit('Liquid Brun Extrait by Fragrance World')).toBe('Liquid Brun')
    expect(hit('Afnan 9 PM EDP &#8211; 100 ml')).toBe('9pm')
  })
  it('holds back unclear titles', () => {
    expect(hit('Amouage Interlude EDP')).toBe('Interlude Man?')
    expect(hit('Armaf Club De Nuit Untold Parfum')).toBe('Club de Nuit Untold?')
    expect(hit('Armaf Club de Nuit Intense EDT')).toBe('Club de Nuit Intense Man?')
    expect(hit('Armaf Club de Nuit Intense for Women')).toBeNull()
  })
  it('asks about a shop’s "… Edition" instead of dropping it', () => {
    expect(hit('Rasasi Hawas Viper Limited Edition')).toBe('Hawas Viper?')
    expect(hit('Rasasi Hawas Viper Blue Edition EDP 100ml')).toBe('Hawas Viper?')
    expect(hit('Rasasi Hawas Ice Limited Edition')).toBeNull()
    expect(hit('Rasasi Hawas Viper Edition')).toBe('Hawas Viper?')
  })
  it('ignores clones, sets, testers and body products', () => {
    for (const t of ['Rasasi Hawas (Inspired)', 'Rasasi Hawas Gift Set', 'Rasasi Hawas Tester', 'Rasasi Hawas Body Spray', 'Rasasi Hawas Oil'])
      expect(hit(t)).toBeNull()
  })
  it('does not read Eau Sauvage as Sauvage', () => {
    const dior = buildMatchIndex([p('Dior', 'Sauvage'), p('Dior', 'Eau Sauvage')])
    expect(matchPerfume(dior, 'Dior Sauvage Eau de Toilette 100ml')).toMatchObject({ sure: true, perfume: { name: 'Sauvage' } })
  })
  it('handles names made only of a gender word', () => {
    expect(hit('Bvlgari Man EDT 100ml')).toBe('Man')
    expect(hit('Bvlgari Man in Black EDP')).toBe('Man in Black')
  })
})

describe('parseSizeMl', () => {
  it('returns one clear size only', () => {
    expect(parseSizeMl('30ml Decant (450+ Spray)')).toBe(30)
    expect(parseSizeMl('Hawas EDP 100 ML')).toBe(100)
    expect(parseSizeMl('Hawas 5ml / 10ml')).toBeNull()
    expect(parseSizeMl('Hawas')).toBeNull()
  })
})
