# Seller Cost Recipe (Simple / Detailed pricing) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a seller save a cost recipe (waste %, vial price per size, packaging, margin) that drives suggested decant prices and profit numbers, while Simple mode stays exactly as today.

**Architecture:** Pure recipe math in `lib/pricing.ts`; profit functions take an optional recipe (null/undefined = today's behaviour). Recipe + mode stored on `seller_settings`. "My profit" Price helper card gets Simple/Detailed tabs; ListingForm and profit readers pass the active recipe.

**Tech Stack:** Next.js (app router), React Query, Supabase, Vitest (`npm test` in `perfume-mvp/`).

**Spec:** `docs/superpowers/specs/2026-12-04-seller-cost-recipe-design.md`

## Global Constraints

- Simple mode output must be byte-identical to today (existing tests in `tests/pricing.test.ts` stay green untouched).
- Formula (decant): `liquid = P/B*ml*(1+waste_pct/100)`; `cost = liquid + vials[ml] (0 if blank) + packaging`; `price = roundTo(pct ? cost*(1+v/100) : cost+v, round_to)`.
- Whole-bottle/partial: existing cost (prorated for partial) + packaging only; no vial, no waste; same margin rule.
- Recipe applies only when `pricing_mode === "detailed"` and `cost_recipe` is non-null.
- Past sales re-evaluated with the current recipe (no snapshot).
- Default vial sizes = `DECANT_SIZES` (3, 5, 10, 15, 20, 30).
- Owner-only RLS already covers `seller_settings`; new columns need no new policy.
- Update `docs/WORKFLOWS.md` section 10 in the same change (project rule).

## Review Focus

- Detailed mode, decant listing with no bottle ml on the cost row: no suggestion / profit is `null`, never `NaN`.
- Vial price missing for a size the seller sells: treated as ৳0, no crash.
- Waste 0, packaging 0, margin 0: valid, price = cost rounded.
- Fixed-taka margin vs % margin give different results from the same cost.
- Seller with an existing `seller_settings` row (no new columns set) loads as Simple with no recipe.
- Switching back to Simple restores today's profit numbers.

---

### Task 1: Recipe math and recipe-aware profit (pure)

**Files:**
- Modify: `perfume-mvp/lib/pricing.ts`
- Test: `perfume-mvp/tests/pricing.test.ts` (append a new `describe("cost recipe")`)

**Interfaces:**
- Produces (all in `lib/pricing.ts`):
  - `type CostRecipe = { waste_pct: number; vials: Record<string, number>; packaging: number; margin_type: "pct" | "fixed"; margin_value: number }`
  - `decantCost(recipe: CostRecipe, cost: CostInfo, ml: number): number | null` — null if `cost.cost_total` or `cost.cost_bottle_ml` is missing/≤0
  - `wholeCost(recipe: CostRecipe, cost: CostInfo, leftMl?: number | null): number | null` — cost (prorated by `leftMl` when given and bottle ml known) + packaging
  - `recipePrice(totalCost: number, recipe: CostRecipe, step?: number): number` — applies margin then `roundTo`; 0 if `totalCost <= 0`
  - `profitFor(price, cost, soldMl?, recipe?: CostRecipe | null)`, `listingMargin(l, cost, recipe?)`, `saleProfit(sale, listing, cost, recipe?)` — new trailing optional param; when set, cost comes from `decantCost`/`wholeCost`.

- [ ] **Step 1: Write failing tests** in `tests/pricing.test.ts`, all using `const cost = { cost_total: 3000, cost_bottle_ml: 100 }` and `const r = { waste_pct: 10, vials: { "5": 40 }, packaging: 10, margin_type: "pct" as const, margin_value: 15 }`:
  - `decantCost(r, cost, 5)` → `215` (165 + 40 + 10)
  - `decantCost({ ...r, waste_pct: 0 }, cost, 5)` → `200`; `recipePrice(200, { ...r, waste_pct: 0 }, 1)` → `230` (the user's worked example)
  - `recipePrice(215, r, 1)` → `247`; `recipePrice(215, r, 10)` → `250`
  - `recipePrice(215, { ...r, margin_type: "fixed", margin_value: 30 }, 1)` → `245`
  - `decantCost(r, cost, 10)` → `330 + 0 + 10 = 340` (blank vial = 0)
  - `decantCost(r, { cost_total: 3000, cost_bottle_ml: null }, 5)` → `null`
  - `wholeCost(r, { cost_total: 10000, cost_bottle_ml: null })` → `10010`; `wholeCost(r, { cost_total: 10000, cost_bottle_ml: 100 }, 50)` → `5010`
  - `saleProfit({ price: 250, qty: 2, size_ml: 5 }, undefined, cost, r)` → `{ revenue: 500, cost: 430, profit: 70 }`
  - `saleProfit` with the same args and no recipe equals today's result (`cost: 300`)
  - `listingMargin({ type: "decant", decant_options: [{ ml: 5, price: 250 }] }, cost, r)` → profit `35`
  - `profitFor(250, cost, 5, null)` equals `profitFor(250, cost, 5)`
- [ ] **Step 2: Run** `npx vitest run tests/pricing.test.ts` — Expected: FAIL (missing exports).
- [ ] **Step 3: Implement** the four exports and thread the optional `recipe` param through `profitFor`, `listingMargin` (worst-case size uses recipe-adjusted per-size margin, still picks lowest profit-per-ml-sold), `saleProfit`. Keep every existing branch unchanged when `recipe` is falsy. Guard every division so a missing bottle ml yields `null`, never `NaN`.
- [ ] **Step 4: Run** `npx vitest run tests/pricing.test.ts` — Expected: all PASS, including the original tests.
- [ ] **Step 5: Commit** `feat: cost recipe math and recipe-aware profit`

### Task 2: Storage — migration and settings query layer

**Files:**
- Create: `supabase/seller-cost-recipe.sql`
- Modify: `perfume-mvp/lib/queries/sellerTools.ts:6-28`
- Modify: `perfume-mvp/tests/listingGrid.test.tsx:26-28` (mock settings objects gain the two new fields)

**Interfaces:**
- Consumes: `CostRecipe` from Task 1.
- Produces:
  - `SellerSettings = { default_margin_pct; round_to; per_ml_rate; pricing_mode: "simple" | "detailed"; cost_recipe: CostRecipe | null }`
  - `DEFAULT_SETTINGS` with `pricing_mode: "simple", cost_recipe: null`
  - `activeRecipe(s: SellerSettings): CostRecipe | null` — returns the recipe only when mode is detailed.
  - `fetchSettings` / `saveSettings` read and write the new columns.

- [ ] **Step 1:** Write `supabase/seller-cost-recipe.sql`: `alter table public.seller_settings add column if not exists pricing_mode text not null default 'simple' check (pricing_mode in ('simple','detailed')), add column if not exists cost_recipe jsonb;`
- [ ] **Step 2:** Update `SellerSettings`, `DEFAULT_SETTINGS`, `fetchSettings` (select new columns; null recipe stays null) and `saveSettings` per the interface above; add `activeRecipe`.
- [ ] **Step 3:** Update the two mock settings in `tests/listingGrid.test.tsx` to include `pricing_mode: "simple", cost_recipe: null`.
- [ ] **Step 4:** Run `npx tsc --noEmit` and `npm test` — Expected: no type errors, all PASS.
- [ ] **Step 5:** Apply the SQL to the Supabase project with the `apply_migration` MCP tool (name `seller_cost_recipe`) — **ask the user first; it changes the live database.** Verify with `list_tables` that both columns exist.
- [ ] **Step 6: Commit** `feat: store seller pricing mode and cost recipe`

### Task 3: Simple / Detailed tabs on My profit

**Files:**
- Modify: `perfume-mvp/app/dashboard/pricing/page.tsx` (Price helper form, lines ~116-134; profit calls at 44, 49, 143)
- Test: `perfume-mvp/tests/pricingPage.test.tsx` (create; mirror the mocking style in `tests/listingGrid.test.tsx`)

**Interfaces:**
- Consumes: `activeRecipe`, `SellerSettings`, `saveSettings` (Task 2); `recipePrice`, `decantCost`, `CostRecipe` (Task 1).
- Produces: a Detailed form, a live worked example, and recipe-aware profit on the page.

- [ ] **Step 1: Write failing test** `pricingPage.test.tsx`: with mocked settings `pricing_mode: "detailed"` and recipe `r` from Task 1, plus one listing/cost, the page shows the **Detailed** tab selected; clicking **Simple** shows the "Usual decant price per ml" input; in Detailed the worked example text contains `৳250` for a 3000/100 ml, 5 ml case at round-to 10.
- [ ] **Step 2:** Run `npx vitest run tests/pricingPage.test.tsx` — Expected: FAIL.
- [ ] **Step 3:** Implement: two tab buttons above the helper card (state initialised from `settings.pricing_mode`). Simple tab = today's fields unchanged. Detailed tab = waste %, a vial price input per `DECANT_SIZES` (blank allowed), packaging per sale, margin type toggle (% / fixed ৳) + value, round-to, and a live worked example for 100 ml paid ৳3000 selling 5 ml. Save writes `pricing_mode` for the active tab and the recipe (numbers parsed, blanks dropped from `vials`, negatives rejected with the existing `marginOk`-style disable). Pass `activeRecipe(settings)` as the new trailing arg to `listingMargin` and both `saleProfit` calls. Plain, non-jargon copy like the rest of the page.
- [ ] **Step 4:** Run `npm test` and `npx tsc --noEmit` — Expected: PASS.
- [ ] **Step 5: Commit** `feat: detailed cost recipe tab on My profit`

### Task 4: Listing form suggestions, grid margin, and docs

**Files:**
- Modify: `perfume-mvp/app/dashboard/listings/listingComponents/ListingForm.tsx:133-148` (`suggestFromCost`)
- Modify: `perfume-mvp/app/dashboard/listings/listingComponents/ListingGrid.tsx:532` (`listingMargin(l, cost, activeRecipe(settings))`)
- Modify: `docs/WORKFLOWS.md` (section 10 diagram + changelog row)
- Test: `perfume-mvp/tests/listingForm.test.tsx` (add one case)

**Interfaces:**
- Consumes: `activeRecipe` (Task 2), `decantCost`, `wholeCost`, `recipePrice` (Task 1).

- [ ] **Step 1: Write failing test** in `listingForm.test.tsx`: with settings `pricing_mode: "detailed"` and recipe `r` (round_to 10), type Decant, cost ৳3000 for 100 ml, size 5 ml selected, pressing the suggest button sets the 5 ml price to `250`. Add a second case: Detailed + cost with no bottle ml → toast error, no price set (no `NaN`).
- [ ] **Step 2:** Run `npx vitest run tests/listingForm.test.tsx` — Expected: new cases FAIL.
- [ ] **Step 3:** In `suggestFromCost`, when `activeRecipe(settings)` is set: intact → `recipePrice(wholeCost(...), recipe, round_to)`; partial → same with `leftMl`; decant → require at least one selected size (else toast "Tap sizes first."), set each selected row's price to `recipePrice(decantCost(recipe, {cost_total, cost_bottle_ml}, r.ml), recipe, round_to)`. Falsy recipe keeps today's code path untouched. Update the grid call in `ListingGrid.tsx`.
- [ ] **Step 4:** Update `docs/WORKFLOWS.md` section 10: add Simple/Detailed branch to the pricing node (`J --> M`), a short paragraph on the recipe, and a changelog row dated 2026-12-04.
- [ ] **Step 5:** Run `npm test`, `npx tsc --noEmit`, `npm run lint` — Expected: PASS, no new warnings.
- [ ] **Step 6: Commit** `feat: listing prices and margins use the cost recipe`

---

**Self-review:** Spec coverage — data (T2), formula/profit (T1), tabs (T3), listing form + grid + WORKFLOWS (T4), tests per task. Names consistent: `CostRecipe`, `decantCost`, `wholeCost`, `recipePrice`, `activeRecipe` used identically across tasks. Review Focus items map to T1 (null guards, blank vial, zero values, fixed margin), T2 (existing row defaults), T3/T4 (mode switching, missing bottle ml).
