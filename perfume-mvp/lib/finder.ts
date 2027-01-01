/** Pure logic behind the perfume finder and the comparison page. Runs in the browser on one small data file. */

/** Cheapest thing you can buy now: [taka, ml]. */
export type Deal = [number, number];
export type FinderPerfume = {
  slug: string; name: string; brand: string; image: string | null; gender: string | null;
  top: string[]; heart: string[]; base: string[]; accords: string[];
  /** Up to 49 ml: decants and small sizes. */
  small: Deal | null;
  /** 50 ml and up. */
  bottle: Deal | null;
  inStock: boolean;
  /** Someone sells it on Cloud PerfumeBD. */
  onSite: boolean;
};
export type Offer = { size_ml: number | null; price: number; in_stock: boolean };

export const isBottle = (ml: number) => ml >= 50;

export function bestDeals(offers: Offer[]) {
  let small: Deal | null = null, bottle: Deal | null = null, inStock = false;
  for (const o of offers) {
    if (!o.in_stock) continue;
    inStock = true;
    if (!o.size_ml || !(o.price > 0)) continue;
    if (isBottle(o.size_ml)) { if (!bottle || o.price < bottle[0]) bottle = [o.price, o.size_ml]; }
    else if (!small || o.price < small[0]) small = [o.price, o.size_ml];
  }
  return { small, bottle, inStock };
}

/** Shops sometimes lose a digit (৳280 for a ৳2,800 bottle). Drops a price under a tenth of the usual price per ml, when at least three offers exist. */
export function dropSlips<T extends { size_ml: number | null; price: number }>(offers: T[]): T[] {
  const perMl = offers.flatMap((o) => (o.size_ml && o.price > 0 ? [o.price / o.size_ml] : [])).sort((a, b) => a - b);
  if (perMl.length < 3) return offers;
  return offers.filter((o) => !o.size_ml || o.price / o.size_ml >= perMl[perMl.length >> 1] / 10);
}

/** What people type instead of the full name. */
const NICKNAMES: Record<string, string> = {
  cdnim: "club de nuit intense man", cdn: "club de nuit", br540: "baccarat rouge 540", adg: "acqua di gio", bdc: "bleu de chanel", jpg: "jean paul gaultier",
  mfk: "maison francis kurkdjian", pdm: "parfums de marly", ysl: "yves saint laurent", lv: "louis vuitton", ck: "calvin klein", dg: "dolce gabbana",
};
const plain = (s: string) =>
  s.normalize("NFD").toLowerCase()
    .replace(/[\u0300-\u036f'’‘`´]/g, "")
    .replace(/\b(\w)\s*&\s*(\w)\b/g, "$1$2") // D&G
    .replace(/[^\p{L}\p{M}\p{N}]+|º/gu, " ")
    .replace(/\bno? ?(?=\d)/g, "n") // No. 5, N°5, N5
    .trim();
const plainNames = new Map<string, string>();

/** One search rule for every perfume box: any word order, accents and punctuation ignored. Give the result "Brand Name". */
export function searchFor(q: string): (full: string) => boolean {
  const words = plain(q).split(" ").filter(Boolean);
  return (full) => {
    let name = plainNames.get(full);
    if (name === undefined) plainNames.set(full, (name = plain(full)));
    const has = (w: string) => name.includes(w) || (/\d/.test(w) && name.replaceAll(" ", "").includes(w)); // "n5", "torino23"
    return words.every((w) => has(w) || (Object.hasOwn(NICKNAMES, w) && name.includes(NICKNAMES[w])));
  };
}

const FRESH = ["citrus", "citrusy", "aquatic", "fresh", "green", "marine", "aromatic", "fresh spicy", "tropical", "salty", "mineral", "tea", "minty", "clean", "soapy", "fresh floral"];
const HEAVY = ["oud", "amber", "ambery", "vanilla", "gourmand", "sweet", "smoky", "tobacco", "leather", "balsamic", "warm spicy", "boozy", "resinous", "incense", "chocolate", "coffee", "caramel", "honey", "oriental", "animalic", "oriental vanilla", "leathery", "warm"];

export type Season = "summer" | "winter";
/** Which Bangladeshi season the scent leans to, from its main accords; both when it is balanced. */
export function seasonsOf(accords: string[]): Season[] {
  const a = accords.map((x) => x.toLowerCase());
  const fresh = a.filter((x) => FRESH.includes(x)).length, heavy = a.filter((x) => HEAVY.includes(x)).length;
  if (fresh + heavy === 0) return [];
  return fresh > heavy ? ["summer"] : heavy > fresh ? ["winter"] : ["summer", "winter"];
}

const PART = /^(absolute|bean|beans|leaf|leaves|wood|oil|oils|accord|flower|flowers|extract|pod|pods|seed|seeds|zest|essence|resin|root|bark|petals|powder|sugar|milk|water|cream|sambac|grandiflorum|orpur)( (absolute|oil|accord|orpur|essence))*$/;
const noteKeys = new Map<string, string>();
/** One spelling per ingredient, so "no oud" also leaves out agarwood. */
function noteKey(note: string): string {
  let k = noteKeys.get(note);
  if (k === undefined) {
    k = note.toLowerCase().replace(/[®™]|\(.*?\)/g, "").replace(/ from .*/, "")
      .replace(/\b(agarwood|oudh|aoud)\b/g, "oud").replace(/\bcedarwood\b/g, "cedar").replace(/\bmusks\b/g, "musk")
      .replace(/\bjasmin\b/g, "jasmine").replace(/\b(mandarin orange|mandarine)\b/g, "mandarin").trim();
    noteKeys.set(note, k);
  }
  return k;
}
/** "rose" finds "Turkish Rose" and "Rose Petals" but not "Rosewood" or "Tea Rose Leaf Tea"-style other notes; "orange" does not find "Orange Blossom". */
export function noteIs(note: string, wanted: string): boolean {
  const n = noteKey(note), w = noteKey(wanted);
  return n === w || n.endsWith(` ${w}`) || (n.startsWith(`${w} `) && PART.test(n.slice(w.length + 1)));
}
export const allNotes = (p: FinderPerfume) => [...p.top, ...p.heart, ...p.base];

export type Size = "any" | "small" | "bottle";
export type Filters = {
  q: string; notes: string[]; no: string[]; season: Season | ""; gender: "" | "men" | "women" | "unisex";
  size: Size; max: number | null; stock: boolean; like: string; cheaper: boolean; sort: "match" | "price";
};
export const NO_FILTERS: Filters = { q: "", notes: [], no: [], season: "", gender: "", size: "any", max: null, stock: false, like: "", cheaper: false, sort: "match" };

export const isFiltering = (f: Filters) =>
  !!(f.notes.length || f.no.length || f.season || f.gender || f.size !== "any" || f.max || f.stock || f.like || f.sort === "price");

export function dealFor(p: FinderPerfume, size: Size): Deal | null {
  if (size === "small") return p.small;
  if (size === "bottle") return p.bottle;
  return p.small && p.bottle ? (p.small[0] <= p.bottle[0] ? p.small : p.bottle) : p.small ?? p.bottle;
}

/** How much cheaper b is than a (0.3 = 30%), per ml and only between comparable sizes. Null when it cannot be said. */
export function saving(a: FinderPerfume, b: FinderPerfume): number | null {
  const pair = a.bottle && b.bottle ? [a.bottle, b.bottle] : a.small && b.small ? [a.small, b.small] : null;
  if (!pair) return null;
  const [[pa, ma], [pb, mb]] = pair;
  // A 3 ml vial always costs more per ml than a 30 ml one, so very different sizes say nothing.
  if (Math.max(ma, mb) / Math.min(ma, mb) > 2) return null;
  return 1 - pb / mb / (pa / ma);
}

/** Rare notes say more than common ones: sharing saffron counts for more than sharing musk. */
export function noteWeights(perfumes: FinderPerfume[]): Map<string, number> {
  const count = new Map<string, number>();
  for (const p of perfumes) for (const n of new Set(allNotes(p).map((x) => x.toLowerCase()))) count.set(n, (count.get(n) ?? 0) + 1);
  return new Map([...count].map(([n, c]) => [n, Math.log(1 + perfumes.length / c)]));
}

/** 0..1: shared notes (rare ones count more) and shared character. */
export function similarity(a: FinderPerfume, b: FinderPerfume, weights: Map<string, number>): number {
  const overlap = (x: Set<string>, y: Set<string>, w: (n: string) => number) => {
    let both = 0, all = 0;
    for (const n of new Set([...x, ...y])) { all += w(n); if (x.has(n) && y.has(n)) both += w(n); }
    return all ? both / all : 0;
  };
  const set = (l: string[]) => new Set(l.map((x) => x.toLowerCase()));
  return 0.6 * overlap(set(allNotes(a)), set(allNotes(b)), (n) => weights.get(n) ?? 1) + 0.4 * overlap(set(a.accords), set(b.accords), () => 1);
}

export type Result = { p: FinderPerfume; deal: Deal | null; matched: string[]; score: number; saving: number | null };
const MIN_SIMILARITY = 0.2;

export function findPerfumes(all: FinderPerfume[], f: Filters, weights: Map<string, number>): Result[] {
  const base = f.like ? all.find((p) => p.slug === f.like) : undefined;
  if (f.like && !base) return []; // an old link to a perfume that is gone
  const named = searchFor(f.q);
  const out: Result[] = [];
  for (const p of all) {
    if (p === base) continue;
    if (!named(`${p.brand} ${p.name}`)) continue;
    const notes = allNotes(p);
    if (f.no.some((n) => notes.some((x) => noteIs(x, n)))) continue;
    if (f.season && !seasonsOf(p.accords).includes(f.season)) continue;
    if (f.gender && !(f.gender === "unisex" ? p.gender === "unisex" : p.gender === "unisex" || !!p.gender?.endsWith(f.gender === "men" ? "masculine" : "feminine"))) continue;
    if (f.stock && !p.inStock) continue;
    const deal = dealFor(p, f.size);
    if ((f.size !== "any" || f.max) && !deal) continue;
    if (f.max && deal![0] > f.max) continue;
    const matched = f.notes.filter((n) => notes.some((x) => noteIs(x, n)));
    if (f.notes.length && !matched.length) continue;
    const less = base ? saving(base, p) : null;
    if (base && f.cheaper && !(less !== null && less > 0.05)) continue;
    const alike = base ? similarity(base, p, weights) : 0;
    if (base && alike < MIN_SIMILARITY) continue;
    out.push({ p, deal, matched, score: alike, saving: less });
  }
  return out.sort((a, b) =>
    b.matched.length - a.matched.length ||
    (f.sort === "price" ? (a.deal?.[0] ?? Infinity) - (b.deal?.[0] ?? Infinity) || 0 : 0) ||
    b.score - a.score ||
    Number(b.p.onSite) - Number(a.p.onSite) || Number(b.p.inStock) - Number(a.p.inStock) ||
    a.p.brand.localeCompare(b.p.brand) || a.p.name.localeCompare(b.p.name));
}

/** Perfumes that fit everything else but were left out because their gender or season is not known. */
export function countUnlabelled(all: FinderPerfume[], f: Filters, weights: Map<string, number>): number {
  if (!f.gender && !f.season) return 0;
  return findPerfumes(all, { ...f, gender: "", season: "" }, weights).filter(({ p }) => {
    const noGender = !!f.gender && !p.gender, noSeason = !!f.season && !seasonsOf(p.accords).length;
    if (!noGender && !noSeason) return false;
    return findPerfumes([p], { ...NO_FILTERS, gender: noGender ? "" : f.gender, season: noSeason ? "" : f.season }, weights).length > 0;
  }).length;
}

/** Filters live in the address bar so a search can be shared or bookmarked. */
export function toQuery(f: Filters): string {
  const p = new URLSearchParams();
  if (f.q.trim()) p.set("q", f.q.trim());
  if (f.notes.length) p.set("notes", f.notes.join(","));
  if (f.no.length) p.set("no", f.no.join(","));
  for (const k of ["season", "gender", "like"] as const) if (f[k]) p.set(k, f[k]);
  if (f.size !== "any") p.set("size", f.size);
  if (f.max) p.set("max", String(f.max));
  if (f.stock) p.set("stock", "1");
  if (f.cheaper && f.like) p.set("cheaper", "1");
  if (f.sort !== "match") p.set("sort", f.sort);
  return p.toString();
}
export function fromQuery(search: string): Filters {
  const p = new URLSearchParams(search);
  const list = (k: string) => (p.get(k) ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean).slice(0, 8);
  const one = <T extends string>(k: string, ok: readonly T[], or: T) => (ok.includes(p.get(k) as T) ? (p.get(k) as T) : or);
  const max = Number(p.get("max"));
  return {
    q: (p.get("q") ?? "").slice(0, 80), notes: list("notes"), no: list("no"),
    season: one("season", ["", "summer", "winter"], ""), gender: one("gender", ["", "men", "women", "unisex"], ""),
    size: one("size", ["any", "small", "bottle"], "any"), max: max > 0 && max < 1e6 ? Math.round(max) : null,
    stock: p.get("stock") === "1", like: p.get("like") ?? "", cheaper: p.get("cheaper") === "1", sort: one("sort", ["match", "price"], "match"),
  };
}
