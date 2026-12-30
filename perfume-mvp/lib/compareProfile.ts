/** Numbers behind the compare charts, worked out from the listed notes and accords only. */
import { allNotes, type FinderPerfume } from '@/lib/finder'

export const FAMILIES: { en: string; bn: string; match: RegExp }[] = [
  { en: 'Fresh', bn: 'ফ্রেশ', match: /\b(fresh|citrus|citrusy|bergamot|lemon|lime|orange(?! blossom)|tangerine|mandarin|grapefruit|yuzu|aquatic|marine|sea|ozonic|mint|minty|green|tea|lavender|aromatic|herbal|sage|basil|clean)\b/ },
  { en: 'Fruity', bn: 'ফলের', match: /\b(fruity|fruits?|apple|pineapple|pear|peach|plum|berry|berries|blackcurrant|raspberry|strawberry|cherry|mango|melon|coconut|fig|lychee|apricot|tropical)\b/ },
  { en: 'Floral', bn: 'ফুলের', match: /\b(floral|flowers?|rose|jasmine|neroli|blossom|iris|violet|tuberose|lily|peony|geranium|ylang|orchid|magnolia|freesia|gardenia)\b/ },
  { en: 'Spicy', bn: 'মশলাদার', match: /\b(spicy|spices?|pepper|cinnamon|cardamom|ginger|nutmeg|clove|saffron|cumin|coriander)\b/ },
  { en: 'Sweet', bn: 'মিষ্টি', match: /\b(sweet|gourmand|vanilla|amber|ambery|tonka|caramel|chocolate|cacao|honey|praline|sugar|coffee|almond|benzoin)\b/ },
  { en: 'Woody', bn: 'কাঠের', match: /\b(woody|woods?|cedar|cedarwood|sandalwood|vetiver|patchouli|oakmoss|moss|mossy|earthy|chypre|oud|agarwood|cypress|pine|guaiac)\b/ },
  { en: 'Smoky', bn: 'স্মোকি', match: /\b(smoky|smoke|incense|leather|leathery|tobacco|resin|resinous|oud|agarwood|labdanum|olibanum|frankincense|myrrh|birch)\b/ },
]

/** 0..1 per family, relative to the perfume's own strongest one. Accords count double. Null when nothing is known. */
export function profile(p: FinderPerfume): number[] | null {
  const words = [...allNotes(p).map((n) => [n, 1] as const), ...p.accords.map((a) => [a, 2] as const)]
  const raw = FAMILIES.map((f) => words.reduce((sum, [w, weight]) => sum + (f.match.test(w.toLowerCase()) ? weight : 0), 0))
  const top = Math.max(...raw)
  return top ? raw.map((v) => v / top) : null
}

/** 0 = hot and humid days, 1 = winter. */
export function warmth(shape: number[]): number {
  const [fresh, fruity, floral, spicy, sweet, woody, smoky] = shape
  const cool = fresh + 0.6 * fruity + 0.3 * floral
  const warm = sweet + 0.8 * spicy + 0.5 * woody + smoky
  return cool + warm ? warm / (cool + warm) : 0.5
}
