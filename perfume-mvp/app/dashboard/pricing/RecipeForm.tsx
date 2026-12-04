"use client";

import { useEffect, useState } from "react";
import { DECANT_SIZES, decantCost, recipePrice, type CostRecipe } from "@/lib/pricing";
import { formatTaka } from "@/lib/listingUtils";

const box = "rounded-lg border border-black/10 bg-white px-3 py-2 text-sm";
const EMPTY: CostRecipe = { waste_pct: 0, vials: {}, packaging: 0, margin_type: "pct", margin_value: 15 };

/** Detailed pricing: waste, vial per size, packaging and margin. Calls onSave with a clean recipe. */
export function RecipeForm({ recipe, round, saving, locked, onSave }: { recipe: CostRecipe | null; round: number; saving: boolean; locked: boolean; onSave: (r: CostRecipe) => void }) {
  const [waste, setWaste] = useState("0");
  const [pack, setPack] = useState("0");
  const [vials, setVials] = useState<Record<string, string>>({});
  const [mType, setMType] = useState<"pct" | "fixed">("pct");
  const [mVal, setMVal] = useState("15");
  useEffect(() => {
    const r = recipe ?? EMPTY;
    setWaste(String(r.waste_pct)); setPack(String(r.packaging)); setMType(r.margin_type); setMVal(String(r.margin_value));
    setVials(Object.fromEntries(Object.entries(r.vials).map(([k, v]) => [k, String(v)])));
  }, [recipe]);

  const num = (s: string) => (s.trim() === "" ? 0 : Number(s));
  const build = (): CostRecipe => ({
    waste_pct: num(waste), packaging: num(pack), margin_type: mType, margin_value: num(mVal),
    vials: Object.fromEntries(Object.entries(vials).filter(([, v]) => v.trim() !== "").map(([k, v]) => [k, Number(v)])),
  });
  const r = build();
  const valid = [r.waste_pct, r.packaging, r.margin_value, ...Object.values(r.vials)].every((n) => Number.isFinite(n) && n >= 0) && (mType !== "pct" || r.margin_value <= 500);
  const example = valid ? decantCost(r, { cost_total: 3000, cost_bottle_ml: 100 }, 5) : null;

  return (
    <form onSubmit={(e) => { e.preventDefault(); if (valid) onSave(r); }} className="mt-3">
      <p className="text-xs text-gray-600">We work out each decant like this: perfume cost (plus what gets wasted) + bottle + packaging, then your profit on top.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="text-sm">Wasted when pouring (%)
          <input type="number" inputMode="decimal" min={0} className={`${box} mt-1 w-full`} value={waste} onChange={(e) => setWaste(e.target.value)} />
          <span className="text-xs text-gray-500">Example: 10 means 5 ml costs the same as 5.5 ml of perfume.</span>
        </label>
        <label className="text-sm">Packaging per sale (৳)
          <input type="number" inputMode="decimal" min={0} className={`${box} mt-1 w-full`} value={pack} onChange={(e) => setPack(e.target.value)} />
        </label>
      </div>
      <p className="mt-4 text-sm">Empty bottle cost for each size (৳). Leave blank if you don&apos;t sell that size.</p>
      <div className="mt-2 grid grid-cols-3 gap-3 sm:grid-cols-6">
        {DECANT_SIZES.map((ml) => (
          <label key={ml} className="text-xs text-gray-600">{ml} ml
            <input type="number" inputMode="decimal" min={0} aria-label={`${ml} ml bottle cost`} className={`${box} mt-1 w-full`} value={vials[String(ml)] ?? ""} onChange={(e) => setVials((v) => ({ ...v, [String(ml)]: e.target.value }))} />
          </label>
        ))}
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm">My profit is
          <select className={`${box} mt-1 w-full`} value={mType} onChange={(e) => setMType(e.target.value as "pct" | "fixed")}>
            <option value="pct">a percent on top of my cost</option>
            <option value="fixed">a fixed amount (৳) on every sale</option>
          </select>
        </label>
        <label className="text-sm">{mType === "pct" ? "Profit (%)" : "Profit (৳)"}
          <input type="number" inputMode="decimal" min={0} className={`${box} mt-1 w-full`} value={mVal} onChange={(e) => setMVal(e.target.value)} />
        </label>
      </div>
      <p className="mt-3 rounded-lg bg-[#f8f7f3] p-3 text-xs text-gray-700" aria-live="polite">
        {example != null
          ? <>Example: you paid ৳3,000 for 100 ml. Your cost for 5 ml is {formatTaka(Math.round(example))}, so 5 ml sells for {formatTaka(recipePrice(example, r, round))}.</>
          : "Fix the numbers above to see an example."}
      </p>
      <button type="submit" disabled={saving || locked || !valid} className="mt-4 min-h-[44px] rounded-xl bg-[#1a1a1a] px-5 text-sm font-medium text-white disabled:opacity-50">{saving ? "Saving…" : "Save"}</button>
    </form>
  );
}
