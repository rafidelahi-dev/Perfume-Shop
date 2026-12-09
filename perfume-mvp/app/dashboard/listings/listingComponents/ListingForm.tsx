"use client";

import { track } from "@/lib/analytics";
import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { uploadToBucket } from "@/lib/queries/storage";
import { qk } from "@/lib/queries/key";
import { fetchMyProfile, updateMyProfile } from "@/lib/queries/profile";
import { bulkInsertListings, fetchListingById, fetchSettings, saveCost, DEFAULT_SETTINGS, activeRecipe } from "@/lib/queries/sellerTools";
import { useSessionUserId } from "@/lib/hooks/useSessionUserId";
import ComboBox from "@/components/ComboBox";
import { usePerfumeAutocomplete } from "@/lib/hooks/usePerfumeAutocomplete";
import { DECANT_SIZES, decantCost, decantRowsFromRate, lineAmount, recipePrice, suggestPrice, wholeCost, type LineOverrides } from "@/lib/pricing";

type ListingType = "intact" | "partial" | "decant";
type DecantRow = { ml: number; price: number | "" };

const BOTTLE_SIZES = [30, 50, 75, 100, 125, 200];
const LAST_TYPE_KEY = "pm:last-listing-type";

const TYPES: { key: ListingType; title: string; hint: string }[] = [
  { key: "intact", title: "Full bottle", hint: "Sealed or unused" },
  { key: "partial", title: "Partial", hint: "Some perfume left" },
  { key: "decant", title: "Decants", hint: "Sold by ml" },
];

const input = "w-full rounded-xl border border-black/10 bg-white px-3 py-3 text-base";
const chip = (on: boolean) =>
  `min-h-[44px] rounded-full border px-4 text-sm font-medium transition ${
    on ? "border-[#1a1a1a] bg-[#1a1a1a] text-white" : "border-black/10 bg-white text-[#1a1a1a] hover:border-[#d4af37]"
  }`;

const n = (v: string): number | "" => (v === "" ? "" : Number(v));

export default function ListingForm({ onPosted }: { onPosted?: () => void }) {
  const qc = useQueryClient();
  const userId = useSessionUserId();
  const params = useSearchParams();
  const { brandSuggestions, nameSuggestions, subBrandSuggestions, onNameSelect } = usePerfumeAutocomplete();
  const fileRef = useRef<HTMLInputElement | null>(null);

  const { data: settings = DEFAULT_SETTINGS } = useQuery({ queryKey: ["seller-settings", userId], queryFn: fetchSettings, enabled: !!userId });
  const { data: me } = useQuery({ queryKey: qk.profile(userId), queryFn: fetchMyProfile, enabled: !!userId });

  const [brand, setBrand] = useState("");
  const [subBrand, setSubBrand] = useState("");
  const [name, setName] = useState("");
  const [type, setType] = useState<ListingType>("intact");
  const [bottleMl, setBottleMl] = useState<number | "">("");
  const [leftMl, setLeftMl] = useState<number | "">("");
  const [price, setPrice] = useState<number | "">("");
  const [perMl, setPerMl] = useState<number | "">("");
  const [decants, setDecants] = useState<DecantRow[]>([]);
  const [images, setImages] = useState<string[]>([]);
  const [costTotal, setCostTotal] = useState<number | "">("");
  const [costMl, setCostMl] = useState<number | "">("");
  const [showCost, setShowCost] = useState(false);
  const [overrides, setOverrides] = useState<LineOverrides>({}); // this listing's cost-line changes, size -> line -> ৳
  const [openCosts, setOpenCosts] = useState<number | null>(null);
  const [otherMl, setOtherMl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // remember the seller's usual type; ?type= (dashboard shortcut) wins
  useEffect(() => {
    const q = params.get("type");
    const saved = typeof window !== "undefined" ? localStorage.getItem(LAST_TYPE_KEY) : null;
    const t = [q, saved].find((v) => v === "partial" || v === "decant" || v === "intact");
    if (t) setType(t as ListingType);
  }, [params]);

  // seller's saved per-ml rate prefills the decant helper
  useEffect(() => {
    if (settings.per_ml_rate && perMl === "") setPerMl(settings.per_ml_rate);
  }, [settings.per_ml_rate]); // eslint-disable-line react-hooks/exhaustive-deps

  // "duplicate" from the grid: /dashboard/listings?from=<id> prefills everything except photos
  const from = params.get("from");
  useEffect(() => {
    if (!from) return;
    fetchListingById(from).then((l) => {
      if (!l) return;
      setBrand(l.brand ?? ""); setSubBrand(l.sub_brand ?? ""); setName(l.perfume_name ?? "");
      setType(l.type); setBottleMl(l.bottle_size_ml ?? ""); setLeftMl(l.partial_left_ml ?? "");
      setPrice(l.price ?? "");
      setDecants(Array.isArray(l.decant_options) ? l.decant_options : []);
      toast.info("Copied. Add photos and post.");
    }).catch(() => {});
  }, [from]);

  const contactMissing = me && !me.whatsapp_number && !me.contact_number && !me.messenger_link;
  const [wa, setWa] = useState("");
  const [savingWa, setSavingWa] = useState(false);

  async function saveWhatsapp() {
    const digits = wa.replace(/[^0-9+]/g, "");
    if (digits.replace(/\D/g, "").length < 10) return toast.error("Enter your full number, like 01712345678.");
    if (!me) return;
    setSavingWa(true);
    try {
      // updateMyProfile rewrites every field, so send the whole profile with the one change
      await updateMyProfile({ ...me, whatsapp_number: digits });
      await qc.invalidateQueries({ queryKey: qk.profile(userId) });
      toast.success("Saved. Buyers can now message you on WhatsApp.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save your number.");
    } finally {
      setSavingWa(false);
    }
  }

  function pickType(t: ListingType) {
    setType(t);
    localStorage.setItem(LAST_TYPE_KEY, t);
  }

  function toggleSize(ml: number) {
    setDecants((rows) => {
      if (rows.some((r) => r.ml === ml)) return rows.filter((r) => r.ml !== ml);
      const rate = perMl === "" ? 0 : Number(perMl);
      const auto = recipePriceFor(ml, overrides);
      const price: number | "" = auto ?? (rate > 0 && !recipe ? decantRowsFromRate([ml], rate, settings.round_to)[0].price : "");
      return [...rows, { ml, price }].sort((a, b) => a.ml - b.ml);
    });
  }

  function applyRate(rate: number | "") {
    setPerMl(rate);
    if (rate === "" || rate <= 0) return;
    setDecants((rows) => rows.map((r) => ({ ...r, price: decantRowsFromRate([r.ml], Number(rate), settings.round_to)[0].price })));
  }

  // Cost -> suggested price(s). Cost bottle ml defaults to the bottle size for full bottles.
  const bottleForCost = costMl !== "" ? Number(costMl) : type === "intact" && bottleMl !== "" ? Number(bottleMl) : 0;
  const margin = settings.default_margin_pct;

  const recipe = activeRecipe(settings);
  useEffect(() => { if (recipe) setShowCost(true); }, [!!recipe]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Price for one decant size from the saved cost lines, or null until cost + bottle ml are known. */
  function recipePriceFor(ml: number, ov: LineOverrides): number | null {
    if (!recipe || !(Number(costTotal) > 0) || !(bottleForCost > 0)) return null;
    const c = decantCost(recipe, { cost_total: Number(costTotal), cost_bottle_ml: bottleForCost, line_overrides: ov }, ml);
    return c == null ? null : recipePrice(c, recipe, settings.round_to) || null;
  }

  function setOverride(ml: number, lineId: string, v: string) {
    const next: LineOverrides = { ...overrides, [String(ml)]: { ...(overrides[String(ml)] ?? {}) } };
    if (v === "") delete next[String(ml)][lineId]; else next[String(ml)][lineId] = Number(v);
    setOverrides(next);
    const p = recipePriceFor(ml, next);
    if (p) setDecants((rows) => rows.map((r) => (r.ml === ml ? { ...r, price: p } : r)));
  }

  function addOtherSize() {
    const ml = Number(otherMl);
    setOtherMl("");
    if (ml > 0 && Number.isFinite(ml) && !decants.some((d) => d.ml === ml)) toggleSize(ml);
  }

  function suggestFromCost() {
    const cost = Number(costTotal);
    if (!(cost > 0)) return toast.error("Enter what you paid first.");
    if (recipe) {
      const info = { cost_total: cost, cost_bottle_ml: bottleForCost > 0 ? bottleForCost : null, line_overrides: overrides };
      if (type !== "intact" && !(bottleForCost > 0)) return toast.error("Enter the bottle size you bought, in ml.");
      if (type === "decant") {
        if (!decants.length) return toast.error("Tap the sizes you sell first.");
        return setDecants((rows) => rows.map((r) => ({ ...r, price: recipePrice(decantCost(recipe, info, r.ml) ?? 0, recipe, settings.round_to) || r.price })));
      }
      const whole = wholeCost(recipe, info, type === "partial" ? Number(leftMl) || null : null);
      if (type === "partial" && !(Number(leftMl) > 0)) return toast.error("Enter ml left first.");
      return setPrice(recipePrice(whole ?? 0, recipe, settings.round_to));
    }
    if (type === "intact") return setPrice(suggestPrice(cost, margin, settings.round_to));
    if (!(bottleForCost > 0)) return toast.error("Enter the bottle size you bought, in ml.");
    const costPerMl = cost / bottleForCost;
    if (type === "partial") {
      if (!(Number(leftMl) > 0)) return toast.error("Enter ml left first.");
      return setPrice(suggestPrice(costPerMl * Number(leftMl), margin, settings.round_to));
    }
    applyRate(Math.round(costPerMl * (1 + margin / 100) * 100) / 100);
  }

  async function onPhotos(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    setUploading(true);
    setError(null);
    try {
      const urls = await uploadToBucket("listing-images", files);
      setImages((p) => [...p, ...urls]);
    } catch (err) {
      const m = err instanceof Error ? err.message : "Upload failed. Try again.";
      setError(m);
      toast.error(m);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function validate(): string | null {
    if (images.length === 0) return "Add at least one photo.";
    if (!brand.trim()) return "Brand is required.";
    if (!name.trim()) return "Perfume name is required.";
    if (type === "intact" && !(Number(bottleMl) > 0)) return "Pick the bottle size.";
    if (type === "partial" && !(Number(leftMl) > 0)) return "Enter how many ml are left.";
    if (type !== "decant" && !(Number(price) > 0)) return "Enter the price.";
    if (type === "decant" && !decants.some((d) => Number(d.price) > 0)) return "Pick at least one size and set its price.";
    return null;
  }

  /** Overrides for sizes that are actually being sold, or null when there are none. */
  function keptOverrides(): LineOverrides | null {
    const out = Object.fromEntries(Object.entries(overrides).filter(([ml, v]) => decants.some((d) => String(d.ml) === ml) && Object.keys(v).length));
    return Object.keys(out).length ? out : null;
  }

  async function submit(keepForNext: boolean) {
    const err = validate();
    if (err) { setError(err); toast.error(err); return; }
    setSaving(true);
    setError(null);
    try {
      const base = { brand: brand.trim(), sub_brand: subBrand.trim() || null, perfume_name: name.trim(), type, images };
      const payload =
        type === "decant"
          ? { ...base, decant_options: decants.filter((d) => Number(d.price) > 0).map((d) => ({ ml: d.ml, price: Number(d.price) })), price: null, bottle_size_ml: null, partial_left_ml: null }
          : { ...base, decant_options: [], price: Number(price), bottle_size_ml: type === "intact" ? Number(bottleMl) : null, partial_left_ml: type === "partial" ? Number(leftMl) : null };
      const { ok, failed } = await bulkInsertListings([payload]);
      if (failed.length) throw new Error(failed[0].message);
      // Fire-and-forget: tell search engines about the new page. Never blocks or fails the post.
      fetch("/api/indexnow", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: ok[0] }) }).catch(() => {});
      if (Number(costTotal) > 0) {
        await saveCost(ok[0], { cost_total: Number(costTotal), cost_bottle_ml: bottleForCost > 0 ? bottleForCost : null, ...(recipe && type === "decant" ? { line_overrides: keptOverrides() } : {}) }).catch(() => toast.error("Posted, but the cost could not be saved."));
      }
      qc.invalidateQueries({ queryKey: qk.userListings(userId) });
      qc.invalidateQueries({ queryKey: qk.dashboardListingStats(userId) });
      qc.invalidateQueries({ queryKey: ["seller-costs"] });
      track("listing_posted", { listing_type: type, count: 1, source: "form" }, { name: "ListingPosted", custom: true, params: { listing_type: type } });
      toast.success(keepForNext ? "Posted. Same details kept, add the next photos." : "Posted! It's live now.");
      setImages([]);
      setCostTotal(""); setCostMl(""); setOverrides({}); setOpenCosts(null);
      if (!keepForNext) {
        setBrand(""); setSubBrand(""); setName(""); setBottleMl(""); setLeftMl(""); setPrice(""); setDecants([]);
        onPosted?.();
      }
    } catch (e) {
      const m = e instanceof Error ? e.message : "Could not post. Try again.";
      setError(m);
      toast.error(m);
    } finally {
      setSaving(false);
    }
  }

  const perMlOf = (r: DecantRow) => (Number(r.price) > 0 ? (Number(r.price) / r.ml).toFixed(0) : null);

  return (
    <form
      onSubmit={(e) => { e.preventDefault(); void submit(false); }}
      className="mb-8 space-y-6 rounded-2xl border border-black/5 bg-white p-5 shadow-sm md:p-6"
    >
      {contactMissing && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <p className="font-semibold">Where should buyers message you?</p>
          <p className="mt-0.5 text-xs">Without a contact number buyers can&apos;t reach you. Add your WhatsApp now, it takes 5 seconds.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <input type="tel" inputMode="tel" value={wa} onChange={(e) => setWa(e.target.value)} placeholder="01712345678" aria-label="Your WhatsApp number" className="min-h-[44px] w-48 rounded-xl border border-amber-300 bg-white px-3 text-base" />
            <button type="button" onClick={saveWhatsapp} disabled={savingWa} className="min-h-[44px] rounded-xl bg-[#1a1a1a] px-4 text-sm font-medium text-white disabled:opacity-60">{savingWa ? "Saving…" : "Save number"}</button>
          </div>
        </div>
      )}

      {/* 1. Photos first: it's the part sellers have ready */}
      <section>
        <p className="mb-1 text-sm font-semibold">Step 1 of 3 · Photos</p>
        <p className="mb-2 text-xs text-gray-500">Take or choose pictures of the bottle. Clear photos sell faster.</p>
        <div className="flex flex-wrap gap-2">
          {images.map((src) => (
            <div key={src} className="relative h-24 w-24 overflow-hidden rounded-xl border">
              <Image src={src} alt="" fill sizes="96px" className="object-cover" />
              <button type="button" onClick={() => setImages((p) => p.filter((s) => s !== src))} aria-label="Remove photo"
                className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-xs text-white">✕</button>
            </div>
          ))}
          <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading}
            className="flex h-24 w-24 flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-[#d4af37]/60 bg-[#fffaf0] text-xs font-medium text-[#6b5600] disabled:opacity-60">
            <span className="text-xl">＋</span>{uploading ? "Uploading…" : "Add photo"}
          </button>
        </div>
        <input ref={fileRef} type="file" accept="image/*" multiple onChange={onPhotos} className="hidden" />
      </section>

      {/* 2. Which perfume */}
      <section className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <p className="text-sm font-semibold md:col-span-2">Step 2 of 3 · Which perfume?</p>
        <ComboBox label="Brand" placeholder="Dior" value={brand} onChange={setBrand} suggestions={brandSuggestions(brand)} required inputClassName={input} />
        <ComboBox
          label="Perfume name" placeholder="Sauvage" value={name} onChange={setName}
          onSelect={(v) => { const b = onNameSelect(v, brand); setBrand(b.brand); setSubBrand(b.sub_brand ?? ""); }}
          suggestions={nameSuggestions(brand, name)} required inputClassName={input}
        />
        {subBrand || brand ? (
          <div className="md:col-span-2">
            <ComboBox label="Version (optional)" placeholder="EDP, Intense, Parfum…" value={subBrand} onChange={setSubBrand} suggestions={subBrandSuggestions(brand, subBrand)} inputClassName={input} />
          </div>
        ) : null}
      </section>

      {/* 3. What are you selling */}
      <section>
        <p className="mb-2 text-sm font-semibold">Step 3 of 3 · What are you selling, and for how much?</p>
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Listing type">
          {TYPES.map((t) => (
            <button key={t.key} type="button" role="radio" aria-checked={type === t.key} onClick={() => pickType(t.key)}
              className={`rounded-xl border px-2 py-3 text-center transition ${type === t.key ? "border-[#1a1a1a] bg-[#1a1a1a] text-white" : "border-black/10 bg-white hover:border-[#d4af37]"}`}>
              <span className="block text-sm font-semibold">{t.title}</span>
              <span className={`block text-[11px] ${type === t.key ? "text-white/70" : "text-gray-500"}`}>{t.hint}</span>
            </button>
          ))}
        </div>

        <div className="mt-4 rounded-xl bg-[#f8f7f3] p-4">
          {type === "intact" && (
            <div className="space-y-3">
              <p className="text-sm font-medium">Bottle size</p>
              <div className="flex flex-wrap gap-2">
                {BOTTLE_SIZES.map((s) => <button key={s} type="button" className={chip(bottleMl === s)} onClick={() => setBottleMl(s)}>{s} ml</button>)}
                <input type="number" inputMode="numeric" min={1} placeholder="Other" aria-label="Other size in ml" value={BOTTLE_SIZES.includes(Number(bottleMl)) ? "" : bottleMl}
                  onChange={(e) => setBottleMl(n(e.target.value))} className="min-h-[44px] w-24 rounded-full border border-black/10 bg-white px-4 text-sm" />
              </div>
              <PriceInput value={price} onChange={setPrice} />
            </div>
          )}
          {type === "partial" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm font-medium">ml left
                <input type="number" inputMode="numeric" min={1} className={`${input} mt-1`} placeholder="e.g. 70" value={leftMl} onChange={(e) => setLeftMl(n(e.target.value))} />
              </label>
              <PriceInput value={price} onChange={setPrice} />
            </div>
          )}
          {type === "decant" && (
            <div className="space-y-3">
              {!recipe && <label className="block text-sm font-medium">Your price per ml (৳)
                <input type="number" inputMode="decimal" min={1} className={`${input} mt-1 sm:w-48`} placeholder="e.g. 120" value={perMl} onChange={(e) => applyRate(n(e.target.value))} />
                <span className="mt-1 block text-xs font-normal text-gray-500">Fills every size below. Change any price by hand if you like. Saved sizes use your rounding ({settings.round_to}).</span>
              </label>}
              {recipe && <p className="text-xs text-gray-500">Prices come from your cost lines. Fill in what you paid under &ldquo;Want to see your profit?&rdquo; below.</p>}
              <p className="text-sm font-medium">Tap the sizes you sell</p>
              <div className="flex flex-wrap gap-2">
                {[...new Set([...DECANT_SIZES, ...decants.map((d) => d.ml)])].sort((a, b) => a - b).map((s) => <button key={s} type="button" className={chip(decants.some((d) => d.ml === s))} onClick={() => toggleSize(s)}>{s} ml</button>)}
                <input type="number" inputMode="numeric" min={1} placeholder="Other ml" aria-label="Other size in ml, then press Enter"
                  value={otherMl} onChange={(e) => setOtherMl(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addOtherSize(); } }} onBlur={addOtherSize}
                  className="min-h-[44px] w-28 rounded-full border border-black/10 bg-white px-4 text-sm" />
              </div>
              {decants.length > 0 && (
                <div className="space-y-2">
                  {decants.map((r) => (
                    <div key={r.ml} className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="w-16 text-sm font-medium">{r.ml} ml</span>
                      <input type="number" inputMode="numeric" min={1} aria-label={`Price for ${r.ml} ml`} className={`${input} flex-1`} placeholder="Price ৳" value={r.price}
                        onChange={(e) => setDecants((rows) => rows.map((x) => (x.ml === r.ml ? { ...x, price: n(e.target.value) } : x)))} />
                      <span className="w-16 text-right text-xs text-gray-500">{perMlOf(r) ? `৳${perMlOf(r)}/ml` : ""}</span>
                    </div>
                    {recipe && recipe.lines.length > 0 && (
                      <div className="pl-[4.5rem] text-xs">
                        <button type="button" onClick={() => setOpenCosts(openCosts === r.ml ? null : r.ml)} className="text-gray-500 underline">{openCosts === r.ml ? "Hide costs" : "See / change costs"}</button>
                        {openCosts === r.ml && (
                          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                            {recipe.lines.map((l) => (
                              <label key={l.id} className="text-gray-600">{l.name} (৳)
                                <input type="number" inputMode="decimal" min={0} aria-label={`${l.name} for ${r.ml} ml`} className="mt-1 w-full rounded-lg border border-black/10 bg-white px-2 py-1.5 text-sm"
                                  placeholder={String(lineAmount(l, r.ml))} value={overrides[String(r.ml)]?.[l.id] ?? ""} onChange={(e) => setOverride(r.ml, l.id, e.target.value)} />
                              </label>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* 4. Private cost: optional, powers suggested prices + profit */}
      <section className="rounded-xl border border-dashed border-black/15 p-4">
        <button type="button" onClick={() => setShowCost((v) => !v)} className="flex w-full items-center justify-between text-left text-sm font-semibold">
          <span>Want to see your profit? <span className="font-normal text-gray-500">Optional, only you see it</span></span>
          <span>{showCost ? "−" : "＋"}</span>
        </button>
        {showCost && (
          <div className="mt-3 space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm">What you paid for the bottle (৳)
                <input type="number" inputMode="numeric" min={1} className={`${input} mt-1`} value={costTotal} onChange={(e) => setCostTotal(n(e.target.value))} />
              </label>
              {type !== "intact" && (
                <label className="block text-sm">Bottle size you bought (ml)
                  <input type="number" inputMode="numeric" min={1} className={`${input} mt-1`} value={costMl} onChange={(e) => setCostMl(n(e.target.value))} />
                </label>
              )}
            </div>
            <button type="button" onClick={suggestFromCost} className="rounded-full border border-[#d4af37] bg-[#fffaf0] px-4 py-2 text-sm font-medium text-[#6b5600]">
              {recipe ? "Suggest a price (detailed)" : `Suggest a price (+${margin}% margin)`}
            </button>
            <p className="text-xs text-gray-500">Only you can see this. Change your default margin in <Link href="/dashboard/pricing" className="underline">My profit</Link>.</p>
          </div>
        )}
      </section>

      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

      <div className="flex flex-col gap-2 sm:flex-row">
        <button type="submit" disabled={saving || uploading} className="min-h-[48px] rounded-xl bg-[#1a1a1a] px-6 font-medium text-[#f8f7f3] hover:opacity-90 disabled:opacity-60">
          {saving ? "Posting…" : "Post listing"}
        </button>
        <button type="button" disabled={saving || uploading} onClick={() => void submit(true)} className="min-h-[48px] rounded-xl border border-black/15 px-6 font-medium hover:bg-black/5 disabled:opacity-60">
          Post &amp; add another with same details
        </button>
      </div>
    </form>
  );
}

function PriceInput({ value, onChange }: { value: number | ""; onChange: (v: number | "") => void }) {
  return (
    <label className="block text-sm font-medium">Price (৳)
      <input type="number" inputMode="numeric" min={1} className={`${input} mt-1`} placeholder="e.g. 12500" value={value} onChange={(e) => onChange(n(e.target.value))} />
    </label>
  );
}
