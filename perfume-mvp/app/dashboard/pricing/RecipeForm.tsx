"use client";

import { useEffect, useState } from "react";
import { DECANT_SIZES, decantCost, recipePrice, type CostRecipe } from "@/lib/pricing";
import { formatTaka } from "@/lib/listingUtils";

const box = "rounded-lg border border-black/10 bg-white px-3 py-2 text-sm";
const SUGGESTED = ["Bottle", "Box", "Wrapping", "Sticker", "Packaging"];

type Row = { id: string; name: string; def: string; sizes: Record<string, string>; whole: boolean };
const newId = () => `l${Math.random().toString(36).slice(2, 8)}`;
const blankRow = (name = ""): Row => ({ id: newId(), name, def: "", sizes: {}, whole: false });

/** Detailed pricing: waste, your own cost lines (each can differ per size), and profit. Calls onSave with a clean recipe. */
export function RecipeForm({ recipe, round, saving, locked, onSave }: { recipe: CostRecipe | null; round: number; saving: boolean; locked: boolean; onSave: (r: CostRecipe) => void }) {
  const [waste, setWaste] = useState("0");
  const [rows, setRows] = useState<Row[]>(() => SUGGESTED.map(blankRow));
  const [sizes, setSizes] = useState<number[]>([...DECANT_SIZES]);
  const [extraSize, setExtraSize] = useState("");
  const [mType, setMType] = useState<"pct" | "fixed">("pct");
  const [mVal, setMVal] = useState("15");

  useEffect(() => {
    if (!recipe) return;
    setWaste(String(recipe.waste_pct)); setMType(recipe.margin_type); setMVal(String(recipe.margin_value));
    setRows(recipe.lines.map((l) => ({ id: l.id, name: l.name, def: String(l.default), whole: !!l.whole, sizes: Object.fromEntries(Object.entries(l.sizes ?? {}).map(([k, v]) => [k, String(v)])) })));
    const used = recipe.lines.flatMap((l) => Object.keys(l.sizes ?? {}).map(Number));
    setSizes([...new Set([...DECANT_SIZES, ...used])].sort((a, b) => a - b));
  }, [recipe]);

  const num = (s: string) => (s.trim() === "" ? 0 : Number(s));
  const setRow = (id: string, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const build = (): CostRecipe => ({
    waste_pct: num(waste), margin_type: mType, margin_value: num(mVal),
    lines: rows.filter((r) => r.name.trim()).map((r) => ({
      id: r.id, name: r.name.trim(), default: num(r.def), ...(r.whole ? { whole: true } : {}),
      sizes: Object.fromEntries(Object.entries(r.sizes).filter(([, v]) => v.trim() !== "").map(([k, v]) => [k, Number(v)])),
    })),
  });
  const r = build();
  const amounts = [r.waste_pct, r.margin_value, ...r.lines.flatMap((l) => [l.default, ...Object.values(l.sizes ?? {})])];
  const valid = amounts.every((x) => Number.isFinite(x) && x >= 0) && r.waste_pct <= 100 && (mType !== "pct" || r.margin_value <= 500);
  const example = valid ? decantCost(r, { cost_total: 3000, cost_bottle_ml: 100 }, 5) : null;

  function addSize() {
    const v = Number(extraSize);
    if (v > 0 && Number.isFinite(v)) setSizes((s) => [...new Set([...s, v])].sort((a, b) => a - b));
    setExtraSize("");
  }
  function copyFromPrevious(rowId: string, ml: number) {
    const i = sizes.indexOf(ml);
    if (i < 1) return;
    setRows((rs) => rs.map((x) => (x.id === rowId ? { ...x, sizes: { ...x.sizes, [String(ml)]: x.sizes[String(sizes[i - 1])] ?? x.def } } : x)));
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); if (valid) onSave(r); }} className="mt-3">
      <p className="text-xs text-gray-600">
        Each decant costs: the perfume (plus what you waste) + every cost below + your profit. Fill the <strong>Same for all</strong> column, then type a different amount only for sizes that differ (for example a bigger box for 15 ml). Leave a size blank to use the same amount.
      </p>
      <label className="mt-3 block text-sm sm:max-w-xs">Wasted when pouring (%)
        <input type="number" inputMode="decimal" min={0} max={100} className={`${box} mt-1 w-full`} value={waste} onChange={(e) => setWaste(e.target.value)} />
        <span className="text-xs text-gray-500">Example: 10 means 5 ml costs the same as 5.5 ml of perfume.</span>
      </label>

      <ul className="mt-4 space-y-3">
        {rows.map((row) => (
          <li key={row.id} className="rounded-xl border border-black/10 p-3">
            <div className="flex flex-wrap items-end gap-3">
              <label className="min-w-0 flex-1 basis-32 text-xs text-gray-500">Cost
                <input aria-label="Cost name" className={`${box} mt-1 w-full`} placeholder="e.g. Box" value={row.name} onChange={(e) => setRow(row.id, { name: e.target.value })} />
              </label>
              <label className="w-28 text-xs text-gray-500">Same for all (৳)
                <input type="number" inputMode="decimal" min={0} aria-label={`${row.name || "Cost"}, same for all`} className={`${box} mt-1 w-full`} value={row.def} onChange={(e) => setRow(row.id, { def: e.target.value })} />
              </label>
              <button type="button" aria-label={`Remove ${row.name || "cost"}`} onClick={() => setRows((rs) => rs.filter((x) => x.id !== row.id))} className="flex h-10 w-10 items-center justify-center rounded-lg text-gray-400 hover:bg-red-50 hover:text-red-600">✕</button>
            </div>
            <p className="mt-3 text-xs text-gray-500">Different for some sizes? Type it here. Blank = same as above.</p>
            <div className="mt-1 grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
              {sizes.map((ml) => (
                <label key={ml} className="text-xs text-gray-500">{ml} ml
                  <input type="number" inputMode="decimal" min={0} aria-label={`${row.name || "Cost"} for ${ml} ml`} placeholder={row.def || "0"} className={`${box} mt-1 w-full`}
                    value={row.sizes[String(ml)] ?? ""} onChange={(e) => setRow(row.id, { sizes: { ...row.sizes, [String(ml)]: e.target.value } })}
                    onDoubleClick={() => copyFromPrevious(row.id, ml)} />
                </label>
              ))}
            </div>
            <label className="mt-3 flex items-center gap-2 text-xs text-gray-600">
              <input type="checkbox" aria-label={`Also charge ${row.name || "this cost"} on whole bottles`} checked={row.whole} onChange={(e) => setRow(row.id, { whole: e.target.checked })} />
              Also charge this when I sell a whole bottle or a partial
            </label>
          </li>
        ))}
      </ul>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
        <button type="button" onClick={() => setRows((rs) => [...rs, blankRow()])} className="min-h-[40px] rounded-full border border-black/15 px-4 hover:bg-black/5">+ Add a cost</button>
        <span className="text-xs text-gray-500 sm:ml-2">Other size:</span>
        <input type="number" inputMode="numeric" min={1} aria-label="Add a size in ml" className={`${box} w-20`} placeholder="ml" value={extraSize} onChange={(e) => setExtraSize(e.target.value)} />
        <button type="button" onClick={addSize} className="min-h-[40px] rounded-full border border-black/15 px-4 hover:bg-black/5">Add size</button>
      </div>
      <p className="mt-1 text-xs text-gray-500">Tip: double-click a size box to copy the amount from the size before it. Sizes are the same for every cost.</p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm">My profit is
          <select className={`${box} mt-1 w-full`} value={mType} onChange={(e) => setMType(e.target.value as "pct" | "fixed")}>
            <option value="pct">a percent on top of my total cost</option>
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
      <button type="submit" disabled={saving || locked || !valid} className="mt-4 min-h-[44px] w-full rounded-xl bg-[#1a1a1a] px-5 sm:w-auto text-sm font-medium text-white disabled:opacity-50">{saving ? "Saving…" : "Save"}</button>
    </form>
  );
}
