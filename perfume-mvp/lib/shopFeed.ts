import { isSkippedTitle, parseSizeMl } from "./shopMatch";

export type FeedItem = {
  product_key: string; url: string; title: string; brand: string;
  size_ml: number | null; price: number; in_stock: boolean;
};

type WooProduct = {
  id: number; name: string; permalink: string; type?: string; parent?: number; variation?: string;
  is_in_stock: boolean; brands?: { name: string }[]; prices: { price: string; currency_minor_unit: number };
};
type ShopifyProduct = {
  id: number; title: string; handle: string; vendor: string;
  variants: { id: number; title: string; price: string; available: boolean }[];
};

const ENTITIES: Record<string, string> = { amp: "&", quot: '"', apos: "'", nbsp: " ", ndash: "–", rsquo: "’", lt: "<", gt: ">" };
export const decode = (s: string) =>
  s.replace(/<[^>]*>/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&([a-z]+);/g, (m, n) => ENTITIES[n] ?? m)
    .replace(/\s+/g, " ").trim();

/** "Size: 30ml Decant" -> 30, and "ML: 100" where the option's own name is the unit -> 100. */
export function variantSize(text: string): number | null {
  const named = /\bml\s*:\s*(\d+(?:\.\d+)?)\s*(?:$|,)/i.exec(text);
  return parseSizeMl(text) ?? (named ? Number(named[1]) : null);
}

export function readWoo(products: WooProduct[], variations: WooProduct[]): FeedItem[] {
  const parents = new Map(products.map((p) => [p.id, p]));
  const item = (p: WooProduct, parent: WooProduct, option: string): FeedItem => ({
    product_key: String(parent.id),
    url: p.permalink,
    title: decode(parent.name),
    brand: (parent.brands ?? []).map((b) => decode(b.name)).join(" "),
    size_ml: variantSize(option) ?? parseSizeMl(decode(parent.name)),
    price: Number(p.prices.price) / 10 ** p.prices.currency_minor_unit,
    in_stock: p.is_in_stock,
  });
  const withOptions = new Set(variations.map((v) => v.parent));
  return clean([
    ...products.filter((p) => !withOptions.has(p.id) && p.type !== "variable").map((p) => item(p, p, "")),
    ...variations.flatMap((v) => {
      const parent = v.parent ? parents.get(v.parent) : undefined;
      const option = decode(v.variation ?? "");
      return parent && !isSkippedTitle(option) ? [item(v, parent, option)] : [];
    }),
  ]);
}

export function readShopify(domain: string, products: ShopifyProduct[]): FeedItem[] {
  return clean(products.flatMap((p) =>
    p.variants.filter((v) => !isSkippedTitle(v.title)).map((v) => ({
      product_key: String(p.id),
      url: `https://${domain}/products/${p.handle}${p.variants.length > 1 ? `?variant=${v.id}` : ""}`,
      title: decode(p.title), brand: decode(p.vendor ?? ""),
      size_ml: variantSize(v.title) ?? parseSizeMl(p.title),
      price: Number(v.price), in_stock: v.available,
    }))));
}

/** One row per link, with a real price and a normal web address. */
function clean(items: FeedItem[]): FeedItem[] {
  const byUrl = new Map<string, FeedItem>();
  for (const i of items) if (i.price > 0 && i.url.startsWith("https://")) byUrl.set(i.url, i);
  return [...byUrl.values()];
}

/** Does robots.txt let us read this path? Covers the "everyone" group and one naming us. */
export function robotsAllow(txt: string, path: string, agent = "cataloguecheck"): boolean {
  let applies = false, inRules = false, best = { len: -1, allow: true };
  for (const raw of txt.split("\n")) {
    const [k, ...rest] = raw.replace(/#.*/, "").split(":");
    const key = k.trim().toLowerCase(), val = rest.join(":").trim();
    if (key === "user-agent") {
      if (inRules) { applies = false; inRules = false; }
      if (val === "*" || val.toLowerCase() === agent) applies = true;
    } else if (key === "allow" || key === "disallow") {
      inRules = true;
      if (!applies || !val) continue;
      const rule = new RegExp("^" + val.replace(/[.+?^{}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\$(?!$)/g, "\\$"));
      if (rule.test(path) && (val.length > best.len || (val.length === best.len && key === "allow"))) {
        best = { len: val.length, allow: key === "allow" };
      }
    }
  }
  return best.allow;
}

const WAIT_MS = 1200;
const BUDGET_MS = 240_000;
const FIELDS = "id,name,permalink,type,parent,variation,is_in_stock,brands,prices";

/** Reads a shop's whole feed, one polite page at a time. Throws if any page fails, so a half-read shop never replaces a full one. */
export async function fetchShopFeed(domain: string, feed: "woo" | "shopify"): Promise<FeedItem[]> {
  const stop = Date.now() + BUDGET_MS;
  const get = async (url: string) => {
    const res = await fetch(url, { headers: { "User-Agent": "CatalogueCheck/1.0" }, cache: "no-store", signal: AbortSignal.timeout(60_000) });
    if (!res.ok) throw new Error(`${domain} answered ${res.status}`);
    return res.text();
  };
  const path = feed === "woo" ? "/wp-json/wc/store/v1/products" : "/products.json";
  if (!robotsAllow(await get(`https://${domain}/robots.txt`), path)) throw new Error(`${domain} does not allow reading its feed`);

  const pages = async <T>(query: string, size: number): Promise<T[]> => {
    const all: T[] = [];
    for (let page = 1; ; page++) {
      if (Date.now() > stop) throw new Error(`${domain} is too slow`);
      const j = JSON.parse(await get(`https://${domain}${path}?${query}&page=${page}`));
      const rows: T[] = Array.isArray(j) ? j : j.products;
      all.push(...rows);
      if (rows.length < size) return all;
      await new Promise((r) => setTimeout(r, WAIT_MS));
    }
  };
  if (feed === "shopify") return readShopify(domain, await pages<ShopifyProduct>("limit=250", 250));
  const products = await pages<WooProduct>(`per_page=100&_fields=${FIELDS}`, 100);
  return readWoo(products, await pages<WooProduct>(`type=variation&per_page=100&_fields=${FIELDS}`, 100));
}
