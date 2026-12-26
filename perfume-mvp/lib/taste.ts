/** Scent Match and "Will I like it?": a visitor's taste is a few perfumes they love and a few they dislike, compared on notes and style. Pure logic; the data comes from the finder file. */
import { accordBn } from "@/lib/accordsBn";
import { allNotes, dealFor, seasonsOf, similarity, type Deal, type FinderPerfume, type Season, type Size } from "@/lib/finder";

export type Taste = { love: string[]; hate: string[] };
export const NO_TASTE: Taste = { love: [], hate: [] };
export const MAX_LOVE = 8;
export const MAX_HATE = 4;
const SLUG = /^[a-z0-9-]{1,80}$/;

const uniq = (l: string[]) => [...new Set(l)];
/** Anything from storage or a link: keep only well-formed slugs, within the limits, never both loved and disliked. */
export function cleanTaste(x: unknown): Taste {
  const list = (v: unknown, max: number) => (Array.isArray(v) ? uniq(v.filter((s): s is string => typeof s === "string" && SLUG.test(s))).slice(0, max) : []);
  const o = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
  const love = list(o.love, MAX_LOVE);
  return { love, hate: list(o.hate, MAX_HATE).filter((s) => !love.includes(s)) };
}

export const tasteFromQuery = (search: string): Taste => {
  const p = new URLSearchParams(search);
  const split = (k: string) => (p.get(k) ?? "").split(",").map((s) => s.trim().toLowerCase());
  return cleanTaste({ love: split("love"), hate: split("hate") });
};
export const tasteToQuery = (t: Taste): string => {
  const p = new URLSearchParams();
  if (t.love.length) p.set("love", t.love.join(","));
  if (t.hate.length) p.set("hate", t.hate.join(","));
  return p.toString();
};

/** Love a perfume (or dislike it); picking it for one side removes it from the other. */
export function addTo(t: Taste, side: "love" | "hate", slug: string): Taste {
  const other = side === "love" ? "hate" : "love";
  return cleanTaste({ [side]: [...t[side], slug], [other]: t[other].filter((s) => s !== slug) });
}
export const removeFrom = (t: Taste, slug: string): Taste => ({ love: t.love.filter((s) => s !== slug), hate: t.hate.filter((s) => s !== slug) });

// --- The match
export type Band = "great" | "good" | "maybe" | "low";
export type Fit = {
  pct: number;
  band: Band;
  /** The loved perfume it is closest to. */
  closest: FinderPerfume;
  /** Notes it shares with what you love, rarest first. */
  shared: string[];
  /** Notes you did not like in other perfumes that this one has too. */
  clash: string[];
};

/** A clone-level similarity is about 0.8, so that is what counts as a full match. Anything less reads as a smaller percentage. */
const FULL = 0.78;
/** A note in over 15% of perfumes (musk, say) says nothing about taste, so it is never blamed. */
const COMMON = Math.log(1 + 1 / 0.15);
const lower = (l: string[]) => l.map((x) => x.toLowerCase());
const bandOf = (pct: number): Band => (pct >= 75 ? "great" : pct >= 55 ? "good" : pct >= 35 ? "maybe" : "low");

/** How well `p` fits a taste, or null when nothing is loved yet. Notes and style only: skin and weather change how a scent wears. */
export function fitFor(p: FinderPerfume, loved: FinderPerfume[], hated: FinderPerfume[], weights: Map<string, number>): Fit | null {
  if (!loved.length) return null;
  const w = (n: string) => weights.get(n) ?? 1;
  const sims = loved.map((l) => similarity(l, p, weights));
  const best = Math.max(...sims);
  const mean = sims.reduce((a, b) => a + b, 0) / sims.length;

  const own = uniq(lower(allNotes(p)));
  const likedSet = new Set(loved.flatMap((l) => [...lower(allNotes(l)), ...lower(l.accords)]));
  const clashing = uniq(lower(hated.flatMap(allNotes))).filter((n) => !likedSet.has(n) && w(n) >= COMMON);
  const clash = own.filter((n) => clashing.includes(n));
  const total = own.reduce((a, n) => a + w(n), 0);
  const penalty = total ? clash.reduce((a, n) => a + w(n), 0) / total : 0;
  // A perfume closer to one you dislike than to any you love is a poor bet even without a single shared note.
  const nearHated = hated.length ? Math.max(...hated.map((h) => similarity(h, p, weights))) : 0;

  const score = Math.max(0, Math.min(1, 0.7 * best + 0.3 * mean - 0.6 * penalty - 0.5 * Math.max(0, nearHated - best)));
  const pct = Math.min(98, Math.round((score / FULL) * 100));
  const shared = uniq(allNotes(p).filter((n) => likedSet.has(n.toLowerCase()))).sort((a, b) => w(b.toLowerCase()) - w(a.toLowerCase())).slice(0, 3);
  return {
    pct, band: bandOf(pct), closest: loved[sims.indexOf(best)], shared,
    clash: uniq(allNotes(p).filter((n) => clash.includes(n.toLowerCase()))).slice(0, 2),
  };
}

export type Pick = { p: FinderPerfume; fit: Fit; deal: Deal | null };
export type Wants = { max: number | null; gender: "" | "men" | "women" | "unisex"; stock: boolean; size: Size };
export const NO_WANTS: Wants = { max: null, gender: "", stock: false, size: "any" };
const MIN_PCT = 30;

/** The perfumes of a taste that exist in the catalogue, in the order given. */
export function knownPerfumes(all: FinderPerfume[], slugs: string[]): FinderPerfume[] {
  const bySlug = new Map(all.map((p) => [p.slug, p]));
  return slugs.map((s) => bySlug.get(s)).filter((p): p is FinderPerfume => !!p);
}

/** Best matches first, from everything in the catalogue except what is already loved or disliked. */
export function bestMatches(all: FinderPerfume[], taste: Taste, weights: Map<string, number>, wants: Wants = NO_WANTS, limit = 12): Pick[] {
  const loved = knownPerfumes(all, taste.love), hated = knownPerfumes(all, taste.hate);
  if (!loved.length) return [];
  const out: Pick[] = [];
  for (const p of all) {
    if (taste.love.includes(p.slug) || taste.hate.includes(p.slug)) continue;
    if (wants.stock && !p.inStock) continue;
    if (wants.gender && !(wants.gender === "unisex" ? p.gender === "unisex" : p.gender === "unisex" || !!p.gender?.endsWith(wants.gender === "men" ? "masculine" : "feminine"))) continue;
    const deal = dealFor(p, wants.size);
    if ((wants.size !== "any" || wants.max) && !deal) continue;
    if (wants.max && deal![0] > wants.max) continue;
    const fit = fitFor(p, loved, hated, weights);
    if (fit && fit.pct >= MIN_PCT) out.push({ p, fit, deal });
  }
  return out
    .sort((a, b) => b.fit.pct - a.fit.pct || Number(b.p.onSite) - Number(a.p.onSite) || Number(b.p.inStock) - Number(a.p.inStock) || a.p.name.localeCompare(b.p.name))
    .slice(0, limit);
}

export type Style = { words: string[]; seasons: Season[] };
/** The accords that run through what you love, most common first. */
export function styleOf(loved: { accords: string[] }[]): Style {
  const count = new Map<string, number>();
  for (const l of loved) for (const a of new Set(lower(l.accords))) count.set(a, (count.get(a) ?? 0) + 1);
  const ranked = [...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  return { words: ranked.slice(0, 3).map(([a]) => a), seasons: seasonsOf(ranked.slice(0, 5).map(([a]) => a)) };
}
export const styleWords = (s: Style, bn: boolean) => s.words.map((w) => (bn ? accordBn(w) : w));

/** A starting row for people who do not know what to type: the biggest brands first, in stock and fully described. */
export function starters(all: FinderPerfume[], n = 12): FinderPerfume[] {
  const byBrand = new Map<string, FinderPerfume[]>();
  for (const p of all) {
    if (!p.image || !p.inStock || allNotes(p).length < 6) continue;
    byBrand.set(p.brand, [...(byBrand.get(p.brand) ?? []), p]);
  }
  return [...byBrand]
    .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
    .slice(0, n)
    .map(([, l]) => [...l].sort((a, b) => Number(b.onSite) - Number(a.onSite) || a.name.localeCompare(b.name))[0]);
}

const list = (l: string[]) => l.join(", ");
/** One or two plain sentences saying why. Notes keep their English names in Bangla text. */
export function whyLines(f: Fit, bn: boolean): string[] {
  const out: string[] = [];
  const close = f.closest.name;
  if (f.shared.length) out.push(bn ? `আপনার পছন্দের ${close}-এর মতো এতেও আছে ${list(f.shared)}।` : `Shares ${list(f.shared)} with ${close}, which you love.`);
  if (f.clash.length) out.push(bn ? `সতর্কতা: এতে ${list(f.clash)} আছে, যা আপনার পছন্দ নয়।` : `Heads-up: it has ${list(f.clash)}, which you did not like.`);
  if (!out.length) out.push(bn ? "নোটের হিসাবে আপনার পছন্দের সাথে মিল কম।" : "Not much in common with your picks on paper.");
  return out;
}
export const bandLabel = (b: Band, bn: boolean) =>
  ({ great: ["Great match", "দারুণ মিল"], good: ["Good match", "ভালো মিল"], maybe: ["Might suit you", "মানাতে পারে"], low: ["Probably not for you", "সম্ভবত আপনার জন্য নয়"] })[b][bn ? 1 : 0];
