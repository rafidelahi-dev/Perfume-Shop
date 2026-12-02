// Bulk-import parsing: spreadsheet rows (CSV/TSV/xlsx) and pasted WhatsApp/Facebook stock lists
// become reviewable listing drafts. Pure functions only; the UI does the reviewing and publishing.

export type ListingKind = "intact" | "partial" | "decant";

export type Draft = {
  key: string;
  brand: string;
  perfume_name: string;
  type: ListingKind;
  bottle_size_ml: number | null;
  partial_left_ml: number | null;
  price: number | null;
  decant_options: { ml: number; price: number }[];
  images: string[];
  /** set when the row came from (or was saved to) the drafts table */
  draftId?: string;
};

/** Minimal CSV/TSV parser (quotes, escaped quotes, CRLF). Delimiter is sniffed from the first line. */
export function parseDelimited(text: string): string[][] {
  const clean = text.replace(/^﻿/, "");
  const first = clean.split(/\r?\n/, 1)[0] ?? "";
  const delim = first.includes("\t") ? "\t" : first.split(";").length > first.split(",").length ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let q = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (q) {
      if (ch === '"' && clean[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === delim) { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && clean[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((c) => c.trim())) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim())) rows.push(row);
  return rows.map((r) => r.map((c) => c.trim()));
}

const HEADERS: Record<string, string[]> = {
  brand: ["brand", "house", "company"],
  name: ["name", "perfume", "perfume name", "fragrance", "product", "title", "item"],
  type: ["type", "kind", "category", "condition"],
  size: ["size", "ml", "bottle", "bottle size", "bottle ml", "volume", "size ml"],
  left: ["left", "partial", "partial left", "remaining", "amount left", "left ml", "ml left"],
  price: ["price", "selling price", "sell price", "rate", "tk", "taka", "bdt", "amount"],
  decants: ["decants", "decant", "decant sizes", "decant prices", "sizes"],
};

export function matchHeader(h: string): string | null {
  const k = h.toLowerCase().replace(/[^a-z]+/g, " ").replace(/\s+/g, " ").trim();
  for (const [field, names] of Object.entries(HEADERS)) if (names.includes(k)) return field;
  return null;
}

const num = (s: string | undefined): number | null => {
  if (!s) return null;
  const m = s.replace(/[,৳\s]/g, "").match(/\d+(?:\.\d+)?/);
  return m ? Number(m[0]) : null;
};

export function toKind(s: string | undefined, fallback: ListingKind = "intact"): ListingKind {
  const v = (s ?? "").toLowerCase();
  if (/decant|sample|vial|\bdec\b/.test(v)) return "decant";
  if (/partial|part|used|left/.test(v)) return "partial";
  if (/intact|sealed|new|full|box|bottle/.test(v)) return "intact";
  return fallback;
}

/** "5ml:500; 10ml:900" or "5=500, 10=900" -> options */
export function parseDecants(s: string | undefined): { ml: number; price: number }[] {
  if (!s) return [];
  return [...s.matchAll(/(\d+(?:\.\d+)?)\s*(?:ml)?\s*[:=\-@x]\s*(?:৳|tk|bdt)?\s*(\d{1,3}(?:,\d{3})+|\d+)/gi)].map((m) => ({
    ml: Number(m[1]),
    price: Number(m[2].replace(/,/g, "")),
  }));
}

let seq = 0;
const newKey = () => `d${Date.now().toString(36)}${seq++}`;

function blank(): Draft {
  return { key: newKey(), brand: "", perfume_name: "", type: "intact", bottle_size_ml: null, partial_left_ml: null, price: null, decant_options: [], images: [] };
}

/** Spreadsheet rows (first row = headers when it looks like headers) -> drafts. */
export function draftsFromTable(rows: string[][]): Draft[] {
  if (!rows.length) return [];
  const map = rows[0].map(matchHeader);
  const hasHeader = map.filter(Boolean).length >= 2;
  const body = hasHeader ? rows.slice(1) : rows;
  // headerless: assume brand, name, type, size, price
  const cols: (string | null)[] = hasHeader ? map : ["brand", "name", "type", "size", "price"];
  return body.map((r) => {
    const get = (f: string) => r[cols.indexOf(f)];
    const d = blank();
    d.brand = (get("brand") ?? "").trim();
    d.perfume_name = (get("name") ?? "").trim();
    const decants = parseDecants(get("decants"));
    d.type = toKind(get("type"), decants.length ? "decant" : get("left") ? "partial" : "intact");
    d.price = num(get("price"));
    if (d.type === "decant") d.decant_options = decants;
    else if (d.type === "partial") d.partial_left_ml = num(get("left")) ?? num(get("size"));
    else d.bottle_size_ml = num(get("size"));
    return d;
  });
}

/** One line of a pasted stock list: "Dior Sauvage EDP 100ml sealed 12500tk", "Aventus decant 5ml 700 10ml 1300". */
export function draftFromLine(line: string): Draft | null {
  let s = line.replace(/^[\s\-*•\d.)]+(?=[A-Za-z])/, "").trim(); // bullets / "1)" prefixes
  if (s.length < 3) return null;
  const d = blank();
  const sizePrice = [...s.matchAll(/(\d+(?:\.\d+)?)\s*ml\s*[-:=@]?\s*(?:৳|tk|bdt)?\s*(\d{1,3}(?:,\d{3})+|\d+)?/gi)];
  const kind = toKind(s, "intact");
  const withPrice = sizePrice.filter((m) => m[2] && Number(m[2].replace(/,/g, "")) >= 50);
  if (kind === "decant" && withPrice.length) {
    d.type = "decant";
    d.decant_options = withPrice.map((m) => ({ ml: Number(m[1]), price: Number(m[2].replace(/,/g, "")) }));
    s = s.replace(/(\d+(?:\.\d+)?)\s*ml\s*[-:=@]?\s*(?:৳|tk|bdt)?\s*(\d{1,3}(?:,\d{3})+|\d+)?/gi, " ");
  } else {
    d.type = kind;
    const ml = sizePrice[0] ? Number(sizePrice[0][1]) : null;
    if (d.type === "partial") d.partial_left_ml = ml;
    else d.bottle_size_ml = ml;
    s = s.replace(/(\d+(?:\.\d+)?)\s*ml/gi, " ");
    const priced = [...s.matchAll(/(?:৳|tk\.?|bdt|price[:\s]*)\s*(\d[\d,]*)|(\d[\d,]*)\s*(?:৳|tk\b|taka|bdt|\/-)/gi)];
    const pm = priced.at(-1);
    let price = pm ? Number((pm[1] ?? pm[2]).replace(/,/g, "")) : null;
    if (price == null) {
      const bare = [...s.matchAll(/\b(\d{3,6})\b/g)].at(-1); // last bare 3-6 digit number
      price = bare ? Number(bare[1]) : null;
    }
    d.price = price;
    if (pm) s = s.replace(pm[0], " ");
    else if (price != null) s = s.replace(new RegExp(`\\b${price}\\b`), " ");
  }
  s = s.replace(/\b(sealed|intact|partial|decants?|samples?|vials?|new|box(ed)?|full|bottle|used|left|only|price|available)\b/gi, " ")
    .replace(/[৳\-–—:|,@/]+/g, " ").replace(/\s+/g, " ").trim();
  d.perfume_name = s;
  return d.perfume_name ? d : null;
}

export function draftsFromText(text: string): Draft[] {
  return text.split(/\r?\n/).map(draftFromLine).filter((d): d is Draft => !!d);
}

/** Reasons a draft can't be published yet. Empty = ready. */
export function draftProblems(d: Draft): string[] {
  const p: string[] = [];
  if (!d.brand.trim()) p.push("brand");
  if (!d.perfume_name.trim()) p.push("name");
  if (d.images.length === 0) p.push("photo");
  if (d.type === "decant") {
    if (!d.decant_options.some((o) => o.ml > 0 && o.price > 0)) p.push("decant sizes");
  } else {
    if (!(d.price && d.price > 0)) p.push("price");
    if (d.type === "intact" && !(d.bottle_size_ml && d.bottle_size_ml > 0)) p.push("bottle size");
    if (d.type === "partial" && !(d.partial_left_ml && d.partial_left_ml > 0)) p.push("ml left");
  }
  return p;
}

/** Row payload in the exact shape the listings table/trigger expects. */
export function draftToPayload(d: Draft) {
  const base = { brand: d.brand.trim(), sub_brand: null, perfume_name: d.perfume_name.trim(), type: d.type, images: d.images };
  if (d.type === "decant") {
    return { ...base, decant_options: d.decant_options.filter((o) => o.ml > 0 && o.price > 0), price: null, bottle_size_ml: null, partial_left_ml: null };
  }
  return {
    ...base,
    decant_options: [],
    price: d.price,
    bottle_size_ml: d.type === "intact" ? d.bottle_size_ml : null,
    partial_left_ml: d.type === "partial" ? d.partial_left_ml : null,
  };
}

export const TEMPLATE_CSV =
  "brand,name,type,size_ml,price,ml_left,decants\n" +
  "Dior,Sauvage EDP,intact,100,12500,,\n" +
  "Armaf,Club de Nuit Intense Man,partial,,6500,70,\n" +
  'Creed,Aventus,decant,,,,"5ml:900; 10ml:1700"\n';

/** Fill a missing brand from a known-brand prefix of the name ("Dior Sauvage" -> Dior / Sauvage); fix brand casing. */
export function autofillBrand(d: Draft, brands: string[]): Draft {
  const out = { ...d };
  const lower = out.brand.trim().toLowerCase();
  if (lower) {
    const hit = brands.find((b) => b.toLowerCase() === lower);
    if (hit) out.brand = hit;
    return out;
  }
  const name = out.perfume_name.trim();
  const hit = brands.find((b) => name.toLowerCase().startsWith(b.toLowerCase() + " "));
  if (hit) {
    out.brand = hit;
    out.perfume_name = name.slice(hit.length).trim();
  }
  return out;
}
