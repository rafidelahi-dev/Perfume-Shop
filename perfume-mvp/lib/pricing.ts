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

/** Per-listing overrides of cost lines: size in ml -> line id -> amount. */
export type LineOverrides = Record<string, Record<string, number>>;
export type CostInfo = { cost_total: number; cost_bottle_ml: number | null; line_overrides?: LineOverrides | null };

/** One named extra cost (bottle, box, sticker…). `sizes` overrides `default` for particular ml sizes. */
export type CostLine = { id: string; name: string; default: number; sizes?: Record<string, number>; whole?: boolean };

/** Detailed-mode cost recipe: waste, extra cost lines, and how profit is added. */
export type CostRecipe = { waste_pct: number; lines: CostLine[]; margin_type: "pct" | "fixed"; margin_value: number };

/** Amount of a line for a size: this listing's override, else the line's size amount, else its default. */
export function lineAmount(line: CostLine, ml: number, overrides?: LineOverrides | null): number {
  return overrides?.[String(ml)]?.[line.id] ?? line.sizes?.[String(ml)] ?? line.default;
}

/** Cost of selling `ml` of a bottle: liquid (+ waste) + every cost line. Null when the bottle size is unknown. */
export function decantCost(recipe: CostRecipe, cost: CostInfo, ml: number): number | null {
  if (!(cost.cost_total > 0) || !(cost.cost_bottle_ml && cost.cost_bottle_ml > 0) || !(ml > 0)) return null;
  const liquid = (cost.cost_total / cost.cost_bottle_ml) * ml * (1 + recipe.waste_pct / 100);
  return liquid + recipe.lines.reduce((a, l) => a + lineAmount(l, ml, cost.line_overrides), 0);
}

/** Cost of a whole bottle or partial (prorated by `leftMl` when the bottle size is known) + lines marked "whole". */
export function wholeCost(recipe: CostRecipe, cost: CostInfo, leftMl?: number | null): number | null {
  if (!(cost.cost_total > 0)) return null;
  const base = leftMl && cost.cost_bottle_ml && cost.cost_bottle_ml > 0 ? (cost.cost_total / cost.cost_bottle_ml) * leftMl : cost.cost_total;
  return base + recipe.lines.filter((l) => l.whole).reduce((a, l) => a + l.default, 0);
}

/** Selling price for a total cost: add the margin (% or fixed taka), then round to `step`. */
export function recipePrice(totalCost: number, recipe: CostRecipe, step = 10): number {
  if (!(totalCost > 0)) return 0;
  const raw = recipe.margin_type === "fixed" ? totalCost + recipe.margin_value : totalCost * (1 + recipe.margin_value / 100);
  return roundTo(raw, step);
}

function profitOver(price: number, c: number) {
  const profit = price - c;
  return { cost: c, profit, marginPct: (profit / c) * 100 };
}

/** Profit of a single price against a cost. Decant: pass the ml sold to prorate the cost. */
export function profitFor(price: number, cost: CostInfo | null | undefined, soldMl?: number, recipe?: CostRecipe | null) {
  if (!cost || !(cost.cost_total > 0) || !(price > 0)) return null;
  if (recipe) {
    const rc = soldMl ? decantCost(recipe, cost, soldMl) : wholeCost(recipe, cost);
    return rc == null ? null : profitOver(price, rc);
  }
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
  cost: CostInfo | null | undefined,
  recipe?: CostRecipe | null
) {
  if (!cost || !(cost.cost_total > 0)) return null;
  const t = (l.type ?? "").toLowerCase();
  if (t === "decant") {
    const opts = (l.decant_options ?? []).filter((o) => o.ml > 0 && o.price > 0);
    if (!opts.length || !cost.cost_bottle_ml) return null;
    if (recipe) {
      // worst case: the size with the lowest profit margin
      const all = opts.map((o) => profitFor(o.price, cost, o.ml, recipe));
      if (all.some((x) => !x)) return null;
      return all.reduce((a, b) => (a!.marginPct <= b!.marginPct ? a : b));
    }
    // worst-case margin: the cheapest per-ml size a buyer can pick
    const worst = opts.reduce((a, b) => (a.price / a.ml <= b.price / b.ml ? a : b));
    return profitFor(worst.price, cost, worst.ml);
  }
  if (!l.price) return null;
  if (recipe) {
    const rc = wholeCost(recipe, cost, t === "partial" ? l.partial_left_ml : null);
    return rc == null ? null : profitOver(Number(l.price), rc);
  }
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
  cost: CostInfo | null | undefined,
  recipe?: CostRecipe | null
) {
  if (!cost || !(cost.cost_total > 0)) return null;
  const revenue = sale.price * sale.qty;
  if (recipe) {
    const one = sale.size_ml ? decantCost(recipe, cost, sale.size_ml) : wholeCost(recipe, cost, listing?.type === "partial" ? listing.partial_left_ml : null);
    if (one == null) return null;
    return { revenue, cost: one * sale.qty, profit: revenue - one * sale.qty };
  }
  let c: number;
  if (sale.size_ml && cost.cost_bottle_ml) c = (cost.cost_total / cost.cost_bottle_ml) * sale.size_ml * sale.qty;
  else if (listing?.type === "partial" && listing.partial_left_ml && cost.cost_bottle_ml) c = (cost.cost_total / cost.cost_bottle_ml) * listing.partial_left_ml * sale.qty;
  else if (sale.size_ml) return null; // decant sale but we don't know the bottle size
  else c = cost.cost_total * sale.qty;
  return { revenue, cost: c, profit: revenue - c };
}
