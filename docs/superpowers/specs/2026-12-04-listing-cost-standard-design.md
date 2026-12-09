# Listing cost standard (cost lines per size) — design

Supersedes the Detailed recipe shape in `2026-12-04-seller-cost-recipe-design.md`. Same modes (Simple / Detailed), same migration
(not yet applied to live DB, so the column shape can still change).

## Intent
Give sellers one standard way to price: perfume cost per ml (+ waste) + any number of named extra cost lines, whose amounts
can differ per size, + profit % on the total. Must make listing *faster*, not slower: more perfumes listed, better priced.

## Goals
- Seller sets cost lines ONCE (My profit > Detailed). Suggested lines: Bottle, Box, Wrapping, Sticker, Packaging. Seller can rename, delete, add own.
- Each line has a default amount and optional per-size overrides ("same for all sizes, except 15 ml = ৳18").
- Listing form (decant) stays one screen: enter what you paid + bottle ml, tap sizes (any ml, typed freely) -> prices fill in. A collapsed
  "See / change the costs" per size lets the seller override lines for that listing.
- Profit on My profit uses the same lines (per-listing overrides included).

## Non-goals
- Forcing every seller to price this way (Simple stays). No platform-wide enforcement.
- Platform-set default amounts (we don't know real BD prices; sellers start from empty suggested lines, amounts ৳0, with the fill-in happening once).

## Approaches (picked: layered, A)
- **A. Set once in settings, auto-applied on every listing, optional per-listing override (chosen).** Lowest friction per listing; full control when wanted.
- B. Enter every cost on every listing form: most flexible, but 6+ fields per size per perfume kills listing speed.
- C. Separate "costing" page apart from listing: extra step per perfume, sellers skip it, profit data goes missing.

## Design
**Recipe (settings.cost_recipe, jsonb):**
`{ waste_pct, margin_type: "pct"|"fixed", margin_value, lines: [{ id, name, default: number, sizes: { "<ml>": number } }] }`
Amount of a line for size `ml` = `sizes[ml] ?? default`.

**Formula (decant, ml):** `liquid = P/B*ml*(1+waste%)`; `extras = sum over lines`; `cost = liquid + extras`; `price = roundTo(margin applied, round_to)`.
Whole bottle / partial: cost (prorated for partial) + lines flagged as per-sale. **Call:** lines apply to whole-bottle sales only via a per-line
checkbox "also charge on whole bottles" (default off; keeps old behaviour where only packaging applied).

**Per-listing override:** `listing_costs.line_overrides jsonb null`: `{ "<ml>": { "<lineId>": amount } }`. Profit and suggested price read recipe lines then overlay this.

**Listing form UX (decant):**
```
Paid ৳[3000]  for [100] ml          (perfume ৳30/ml)
Sizes: [5][10][15] [+ any ml]
 5 ml   ৳250   cost ৳218  [see costs v]
10 ml   ৳460   cost ৳398
```
"see costs" expands to the line amounts for that size; editing one saves as an override for this listing only. Prices stay editable by hand as today.

**My profit > Detailed:** table of lines x sizes with "same for all" default column and per-size cells, "copy from previous size", "+ add cost", waste, profit, rounding, live example.

## Constraints
- Simple mode behaviour unchanged. Costs stay in owner-only tables. Update `docs/WORKFLOWS.md` in the same change.

## Left to builder
Exact copy, validation bounds (amounts >= 0, waste <= 100, pct margin <= 500), rename of v1 recipe code/tests to the lines model.
