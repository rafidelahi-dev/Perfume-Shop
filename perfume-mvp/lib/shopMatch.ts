/**
 * One strict rule for "is this product exactly that perfume?", used for other
 * shops' products and for deciding who to alert about a new listing. A wrong
 * match shows a wrong price or sends a wrong SMS, so anything unclear is
 * returned with sure: false and waits for a person.
 */
export type MatchPerfume = { id: string; name: string; brand: string; gender_lean?: string | null }
export type Match<P> = { perfume: P; sure: boolean }

type Gender = 'm' | 'w' | 'both' | null
type Parsed = { hard: string[]; gender: Gender; conc: Set<string> }
type Entry<P> = { perfume: P; gender: Gender; conc: Set<string> }
type BrandEntry<P> = { aliases: string[][]; tokens: Set<string>; names: Map<string, Entry<P>[]> }
export type MatchIndex<P> = BrandEntry<P>[]

const NOISE = new Set(
  ('perfume perfumes fragrance spray for by the and of in de du la le les a an decant decants bangladesh bd price everyone ' +
    'unisex original authentic full bottle intact new sealed ml natural vaporisateur').split(' ')
)
const MEN = new Set(['men', 'man', 'mens', 'him', 'his', 'homme', 'male', 'gents', 'uomo'])
const WOMEN = new Set(['women', 'woman', 'womens', 'her', 'femme', 'ladies', 'lady', 'donna'])
const CONC = new Set(['edp', 'edt', 'edc', 'extrait', 'parfum'])

/** Other ways shops write a brand. The catalogue's own spelling always works. */
const BRAND_ALIASES: Record<string, string[]> = {
  'ysl': ['yves saint laurent', 'saint laurent'],
  'maison francis kurkdjian': ['mfk', 'francis kurkdjian'],
  'jean paul gaultier': ['jpg', 'gaultier'],
  'paco rabanne': ['rabanne'],
  'giorgio armani': ['armani', 'emporio armani'],
  'dior': ['christian dior'],
  'dolce & gabbana': ['dolce gabbana', 'd&g', 'd & g'],
  'parfums de marly': ['pdm', 'marly'],
  'by kilian': ['kilian'],
  'hugo boss': ['boss', 'hugo'],
  'salvatore ferragamo': ['ferragamo'],
  'maison margiela': ['margiela', 'maison martin margiela'],
  'arabiyat prestige': ['arabiyat'],
  'al haramain': ['haramain'],
  'french avenue': ['fragrance world', 'french avenue fragrance world'],
  'montblanc': ['mont blanc'],
  'calvin klein': ['ck'],
  'louis vuitton': ['lv'],
  'lattafa': ['lattafa pride', 'rave lattafa'],
  'viktor&rolf': ['viktor rolf'],
  'ibrahim al qurashi': ['ibraheem al qurashi', 'ibrahim alqurashi'],
  'ahmed al maghribi': ['ahmed maghribi'],
  'van cleef & arpels': ['van cleef'],
}

/** Not the perfume itself: samples in bulk, clones, oils, sets, body products, used bottles. */
const SKIP =
  /\b(testers?|sets?|combos?|bundles?|packages?|packs?|gift|giftbox|oils?|attars?|inspired|inspiration|clones?|dupes?|impression|alternative|recreation|deo|deodorants?|body|mist|lotion|shower|shampoo|gel|soap|refill|empty|used|partial|candles?|air freshener|bakhoor|sample vials?)\b/i

export const isSkippedTitle = (title: string) => SKIP.test(title)

const decode = (s: string) =>
  s
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&amp;/g, '&')
    .replace(/&[a-z]+;/g, ' ')

const plain = (s: string) =>
  decode(s)
    .normalize('NFKD')
    .replace(/[̀-ͯ'’‘`]/g, '')
    .toLowerCase()

const words = (s: string) => plain(s).match(/[a-z0-9]+/g) ?? []

function parse(text: string): Parsed {
  const t = plain(text)
    .replace(/eau de parfum/g, ' edp ')
    .replace(/eau de toilette/g, ' edt ')
    .replace(/eau de cologne/g, ' edc ')
    .replace(/extrait( de parfum)?/g, ' extrait ')
    .replace(/\d+(\.\d+)?\s*ml\b/g, ' ')
    .replace(/\d+(\.\d+)?\s*(fl\.?\s*)?oz\b/g, ' ')
    .replace(/100\s*%/g, ' ')
    .replace(/\b(\d)\s+(am|pm)\b/g, '$1$2')
  const hard: string[] = []
  const conc = new Set<string>()
  let men = false
  let women = false
  for (const w of t.match(/[a-z0-9]+/g) ?? []) {
    if (MEN.has(w)) men = true
    else if (WOMEN.has(w)) women = true
    else if (CONC.has(w)) conc.add(w)
    else if (!NOISE.has(w)) hard.push(w)
  }
  // "Pour Homme" is a gender word, "pour" alone carries nothing.
  return { hard: hard.filter((w) => w !== 'pour'), gender: men && women ? 'both' : men ? 'm' : women ? 'w' : null, conc }
}

const key = (tokens: string[], brand: Set<string>) => {
  const rest = tokens.filter((t) => !brand.has(t))
  return rest.sort().join(' ')
}

export function buildMatchIndex<P extends MatchPerfume>(perfumes: P[]): MatchIndex<P> {
  const byBrand = new Map<string, BrandEntry<P>>()
  for (const perfume of perfumes) {
    const b = perfume.brand.trim().toLowerCase()
    let entry = byBrand.get(b)
    if (!entry) {
      const aliases = [b, ...(BRAND_ALIASES[b] ?? [])].map(words)
      entry = { aliases, tokens: new Set(aliases.flat()), names: new Map() }
      byBrand.set(b, entry)
    }
    const { hard, gender, conc } = parse(perfume.name)
    const k = key(hard, entry.tokens)
    entry.names.set(k, [...(entry.names.get(k) ?? []), { perfume, gender, conc }])
  }
  return [...byBrand.values()]
}

/** 0 = a different perfume, 1 = maybe, 2 = the same. */
function fit<P extends MatchPerfume>(e: Entry<P>, t: Parsed): 0 | 1 | 2 {
  let unsure = false
  const lean = e.perfume.gender_lean ?? ''
  if (e.gender) {
    if (t.gender === (e.gender === 'm' ? 'w' : 'm')) return 0
    if (t.gender !== e.gender) unsure = true
  } else if ((t.gender === 'w' && /(^|_)masculine/.test(lean)) || (t.gender === 'm' && /feminine/.test(lean))) {
    unsure = true
  }
  if (e.conc.size > 0) {
    if (t.conc.size === 0) unsure = true
    else if (![...e.conc].every((c) => t.conc.has(c))) return 0
  } else if (t.conc.has('parfum')) {
    unsure = true // "X Parfum" is often its own release next to plain "X"
  }
  return unsure ? 1 : 2
}

/** The catalogue perfume a product title names, or null. `brand` is the shop's or seller's separate brand field. */
export function matchPerfume<P extends MatchPerfume>(index: MatchIndex<P>, title: string, brand = ''): Match<P> | null {
  if (isSkippedTitle(title)) return null
  const t = parse(title)
  const inTitle = new Set(words(title))
  const inBrand = new Set(words(brand))
  const found: { entry: Entry<P>; score: number; depth: number }[] = []
  for (const b of index) {
    const named = b.aliases.some((a) => a.every((w) => inTitle.has(w))) || b.aliases.some((a) => a.every((w) => inBrand.has(w)))
    if (!named) continue
    const k = key(t.hard, b.tokens)
    for (const entry of b.names.get(k) ?? []) {
      // A name with nothing left but "Man" or "Pour Homme" needs that word in the title.
      if (!k && !entry.gender && entry.conc.size === 0 && !words(entry.perfume.name).some((w) => inTitle.has(w))) continue
      const score = fit(entry, t)
      if (score) found.push({ entry, score, depth: entry.conc.size + (entry.gender ? 1 : 0) })
    }
  }
  if (found.length === 0) {
    // "Odyssey Aqua Elixir Limited Edition": retry without the shop's "… Edition", but a person has to confirm it.
    // Drop only "Edition" first ("Aqua Edition" is Aqua), then the word before it too ("Blue Edition").
    for (const suffix of [/\b(edition|collection)\b/i, /\S+\s+(edition|collection)\b/i]) {
      const short = title.replace(suffix, ' ')
      const m = short === title ? null : matchPerfume(index, short, brand)
      if (m) return { perfume: m.perfume, sure: false }
    }
    return null
  }
  found.sort((a, b) => b.score - a.score || b.depth - a.depth)
  const [best, next] = found
  const tie = !!next && next.score === best.score && next.depth === best.depth
  return { perfume: best.entry.perfume, sure: best.score === 2 && !tie }
}

/** The one size a title or option names ("30ml Decant (450+ Spray)" is 30), or null when it names none or several. */
export function parseSizeMl(text: string): number | null {
  const sizes = new Set([...plain(text).matchAll(/(\d+(?:\.\d+)?)\s*ml\b/g)].map((m) => Number(m[1])))
  const [only] = sizes
  return sizes.size === 1 && only > 0 && only <= 1000 ? only : null
}
