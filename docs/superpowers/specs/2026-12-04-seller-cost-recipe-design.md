# Seller cost recipe (Simple / Detailed pricing) — short design

## Intent
Sellers price decants as: liquid cost (+ wastage) + vial + packaging, then add profit. Today's tool only
knows a flat per-ml selling rate and bottle cost, so profit ignores vial/packaging/waste and is overstated.
Add an optional **Detailed** mode; keep today's behaviour as **Simple**.

## Goals
- Seller saves a "cost recipe" once; it drives suggested decant prices AND profit numbers.
- Simple mode behaves exactly as now. Existing sellers unaffected.

## Non-goals
- Per-listing recipes (rejected: retyping vial prices on every perfume).
- Separate calculator page (rejected: profit would stay overstated).
- Competitor-price matching, size-tier per-ml discounts.

## Approaches (picked: A)
- **A. Mode switch in "My profit"** — Simple/Detailed tabs on the Price helper card; recipe on `seller_settings`. Chosen.
- B. Standalone calculator page — no migration but profit stays wrong, two places to set prices.
- C. Recipe per listing — flexible but repetitive.

## Design
**Data:** `seller_settings` gets `pricing_mode text default 'simple'` (`simple|detailed`) and
`cost_recipe jsonb null`:
`{ waste_pct, vials: { "<ml>": taka }, packaging, margin_type: "pct"|"fixed", margin_value }`.
Existing `default_margin_pct`, `round_to`, `per_ml_rate` stay (Simple mode + rounding).

**Formula (decant, size ml, bottle paid P / bottle ml B):**
```
liquid = P/B * ml * (1 + waste_pct/100)
cost   = liquid + vials[ml] (0 if blank) + packaging
price  = roundTo(pct ? cost*(1+v/100) : cost+v, round_to)
```
Whole-bottle/partial: cost = existing cost + packaging only; margin same rule. No vial, no waste.

**Code touch points:** `lib/pricing.ts` (new pure `recipeCost`, `recipePrice`; `profitFor`/`saleProfit`/`listingMargin`
take optional recipe, apply only when mode is detailed), `lib/queries/sellerTools.ts` (settings type + fetch/save),
`app/dashboard/pricing/page.tsx` (tabs + Detailed form with live worked example),
`ListingForm.tsx` (suggest prices from recipe when detailed), `docs/WORKFLOWS.md` (new seller flow), Supabase migration.

**Tests:** unit tests for `recipePrice` using the 3000/100ml, 5ml, vial 40, pack 10, 15% example, plus blank vial, fixed-taka margin, waste 10%, and profit with recipe vs without.

## Calls I made (override freely)
- Waste is a % of liquid; packaging is per decant sale; blank vial sizes cost ৳0.
- Default vial sizes shown: 3, 5, 10, 15, 20, 30 ml (same as `DECANT_SIZES`).
- Last-saved tab = active mode.
- Past logged sales are re-evaluated with the current recipe (no snapshot of recipe at sale time).

## Left to the builder
Exact form layout/copy, RLS on new columns (same as existing `seller_settings` policy), input validation bounds.
