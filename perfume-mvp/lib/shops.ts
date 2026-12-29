/** Bangladeshi shops whose public product feed we may read (checked against their robots.txt on every run). */
export const SHOPS: Record<string, { name: string; feed: "woo" | "shopify" | "pages" }> = {
  "decantworldbd.com": { name: "Decant World BD", feed: "woo" },
  "perfumiabd.com": { name: "Perfumia BD", feed: "woo" },
  "scentzonebd.com": { name: "ScentzoneBD", feed: "woo" },
  "buyperfumeinbangladesh.com": { name: "BPIB", feed: "woo" },
  "budgetperfumes.com.bd": { name: "Budget Perfumes", feed: "woo" },
  "fragwavebd.com": { name: "FragWave BD", feed: "woo" },
  "fragranticabangladesh.com": { name: "Fragrantica Bangladesh", feed: "woo" },
  "zynbd.com": { name: "ZYN BD", feed: "woo" },
  "authenticperfumebd.com": { name: "Authentic Perfume BD", feed: "woo" },
  "whifftray.com": { name: "Whiff Tray", feed: "woo" },
  "aromahousebd.com": { name: "Aroma House BD", feed: "shopify" },
  // Its bulk feed refuses us, so its known product pages are re-read in batches ("pages").
  "sundora.com.bd": { name: "Sundora", feed: "pages" },
};
export const shopName = (domain: string) => SHOPS[domain]?.name ?? domain;

/** Prices older than this are not shown: the shop's feed has stopped answering. */
export const OFFER_MAX_AGE_DAYS = 10;
