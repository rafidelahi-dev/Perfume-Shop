// Pure pricing helpers for the seller tools (per-ml decant pricing, margins, profit).

export const DECANT_SIZES = [3, 5, 10, 15, 20, 30] as const;

export function roundTo(n: number, step: number): number {
  if (!Number.isFinite(n)) return 0;
  return step > 1 ? Math.round(n / step) * step : Math.round(n);
}

/** Price that earns `marginPct` on top of `cost` (markup on cost), rounded to `step`. */
export function suggestPrice(cost: number, marginPct: number, step = 10): number {
  if (!(cost > 0)) return 0;
  return roundTo(cost * (1 + marginPct / 100), step);
}

/** Decant rows for the chosen sizes at a flat per-ml rate. */
export function decantRowsFromRate(sizes: number[], perMl: number, step = 10) {
  return sizes
    .filter((ml) => ml > 0)
    .sort((a, b) => a - b)
    .map((ml) => ({ ml, price: Math.max(step > 1 ? step : 1, roundTo(ml * perMl, step)) }));
}

export type CostInfo = { cost_total: number; cost_bottle_ml: number | null };

/** Profit of a single price against a cost. Decant: pass the ml sold to prorate the cost. */
export function profitFor(price: number, cost: CostInfo | null | undefined, soldMl?: number) {
  if (!cost || !(cost.cost_total > 0) || !(price > 0)) return null;
  let c = cost.cost_total;
  if (soldMl && cost.cost_bottle_ml && cost.cost_bottle_ml > 0) c = (cost.cost_total / cost.cost_bottle_ml) * soldMl;
  const profit = price - c;
  return { cost: c, profit, marginPct: (profit / c) * 100 };
}

/**
 * Margin of a listing's cheapest-per-ml offer vs. cost per ml (decant / partial) or price vs. cost (intact).
 * Returns null when the cost is missing or can't be prorated.
 */
export function listingMargin(
  l: { type?: string | null; price?: number | null; partial_left_ml?: number | null; decant_options?: { ml: number; price: number }[] | null },
  cost: CostInfo | null | undefined
) {
  if (!cost || !(cost.cost_total > 0)) return null;
  const t = (l.type ?? "").toLowerCase();
  if (t === "decant") {
    const opts = (l.decant_options ?? []).filter((o) => o.ml > 0 && o.price > 0);
    if (!opts.length || !cost.cost_bottle_ml) return null;
    // worst-case margin: the cheapest per-ml size a buyer can pick
    const worst = opts.reduce((a, b) => (a.price / a.ml <= b.price / b.ml ? a : b));
    return profitFor(worst.price, cost, worst.ml);
  }
  if (!l.price) return null;
  if (t === "partial" && l.partial_left_ml && cost.cost_bottle_ml) {
    return profitFor(Number(l.price), { cost_total: (cost.cost_total / cost.cost_bottle_ml) * l.partial_left_ml, cost_bottle_ml: null });
  }
  return profitFor(Number(l.price), cost);
}

/**
 * Profit of one logged sale. Decant sales prorate the bottle cost by ml sold; a whole-bottle sale of a
 * partial prorates by the ml that was left. Returns null when there is no cost on file.
 */
export function saleProfit(
  sale: { price: number; qty: number; size_ml: number | null },
  listing: { type?: string | null; partial_left_ml?: number | null } | undefined,
  cost: CostInfo | null | undefined
) {
  if (!cost || !(cost.cost_total > 0)) return null;
  const revenue = sale.price * sale.qty;
  let c: number;
  if (sale.size_ml && cost.cost_bottle_ml) c = (cost.cost_total / cost.cost_bottle_ml) * sale.size_ml * sale.qty;
  else if (listing?.type === "partial" && listing.partial_left_ml && cost.cost_bottle_ml) c = (cost.cost_total / cost.cost_bottle_ml) * listing.partial_left_ml * sale.qty;
  else if (sale.size_ml) return null; // decant sale but we don't know the bottle size
  else c = cost.cost_total * sale.qty;
  return { revenue, cost: c, profit: revenue - c };
}
