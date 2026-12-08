"use client";

import { track } from "@/lib/analytics";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { uploadToBucket } from "@/lib/queries/storage";
import { bulkInsertListings, deleteDrafts, fetchDrafts, saveDrafts } from "@/lib/queries/sellerTools";
import { qk } from "@/lib/queries/key";
import { useSessionUserId } from "@/lib/hooks/useSessionUserId";
import { usePerfumeAutocomplete } from "@/lib/hooks/usePerfumeAutocomplete";
import {
  autofillBrand, draftProblems, draftToPayload, draftsFromTable, draftsFromText, parseDelimited, TEMPLATE_CSV,
  type Draft, type ListingKind,
} from "@/lib/bulkImport";

const MAX_ROWS = 200;
const cell = "w-full rounded-lg border border-black/10 bg-white px-2 py-2 text-sm";

function decantText(d: Draft) {
  return d.decant_options.map((o) => `${o.ml}ml:${o.price}`).join("; ");
}

export default function ImportPage() {
  const qc = useQueryClient();
  const userId = useSessionUserId();
  const { knownBrands } = usePerfumeAutocomplete();
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [paste, setPaste] = useState("");
  const [showUpload, setShowUpload] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: number; failed: { name: string; message: string }[] } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const photoRef = useRef<HTMLInputElement>(null);
  const rowPhotoRef = useRef<HTMLInputElement>(null);
  const [photoRow, setPhotoRow] = useState<string | null>(null);

  // drafts saved earlier come back into the same review table
  const { data: saved } = useQuery({ queryKey: ["listing-drafts", userId], queryFn: fetchDrafts, enabled: !!userId, staleTime: 0 });
  const [loadedSaved, setLoadedSaved] = useState(false);
  useEffect(() => {
    if (saved && !loadedSaved) {
      setLoadedSaved(true);
      if (saved.length) setDrafts((cur) => (cur.length ? cur : saved));
    }
  }, [saved, loadedSaved]);

  const ready = useMemo(() => drafts.filter((d) => draftProblems(d).length === 0), [drafts]);
  const needPhoto = drafts.filter((d) => d.images.length === 0).length;

  function load(list: Draft[]) {
    if (!list.length) return toast.error("Could not find any perfumes in that. Check the format below.");
    const brands = knownBrands();
    const capped = list.slice(0, MAX_ROWS).map((d) => autofillBrand(d, brands));
    if (list.length > MAX_ROWS) toast.info(`Loaded the first ${MAX_ROWS} rows. Import the rest in a second batch.`);
    setDrafts((cur) => [...cur, ...capped]); // append: saved drafts stay in the table
    setShowUpload(false);
    setPaste("");
    setResult(null);
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setBusy(true);
    try {
      if (/\.xlsx$/i.test(f.name)) {
        const { readSheet } = await import("read-excel-file/browser");
        const rows = (await readSheet(f)) as unknown[][];
        load(draftsFromTable(rows.map((r) => r.map((c) => (c == null ? "" : String(c))))));
      } else if (/\.(csv|tsv|txt)$/i.test(f.name)) {
        load(draftsFromTable(parseDelimited(await f.text())));
      } else {
        toast.error("Use an .xlsx or .csv file. In Excel: File → Save As → CSV.");
      }
    } catch {
      toast.error("Could not read that file. Try saving it as CSV.");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function fromPaste() {
    // Excel/Sheets copy gives tab-separated cells; anything else is treated as a WhatsApp-style list
    load(paste.includes("\t") ? draftsFromTable(parseDelimited(paste)) : draftsFromText(paste));
  }

  const patch = (key: string, p: Partial<Draft>) => setDrafts((r) => r.map((d) => (d.key === key ? { ...d, ...p } : d)));

  async function upload(files: File[]) {
    setBusy(true);
    try {
      return await uploadToBucket("listing-images", files);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed.");
      return [];
    } finally {
      setBusy(false);
    }
  }

  async function assignInOrder(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    if (photoRef.current) photoRef.current.value = "";
    if (!files.length) return;
    const targets = drafts.filter((d) => d.images.length === 0).slice(0, files.length);
    const urls = await upload(files.slice(0, targets.length));
    setDrafts((rows) => rows.map((d) => { const i = targets.findIndex((t) => t.key === d.key); return i >= 0 && urls[i] ? { ...d, images: [urls[i]] } : d; }));
    toast.success(`Added ${urls.length} photo${urls.length === 1 ? "" : "s"} in row order.`);
  }

  async function rowPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (rowPhotoRef.current) rowPhotoRef.current.value = "";
    if (!files.length || !photoRow) return;
    const urls = await upload(files);
    setDrafts((rows) => rows.map((d) => (d.key === photoRow ? { ...d, images: [...d.images, ...urls] } : d)));
  }

  async function publish() {
    if (!ready.length) return;
    setBusy(true);
    try {
      const { ok, failed } = await bulkInsertListings(ready.map(draftToPayload));
      const failedKeys = new Set(failed.map((f) => ready[f.index].key));
      const okKeys = new Set(ready.filter((d) => !failedKeys.has(d.key)).map((d) => d.key));
      setDrafts((rows) => rows.filter((d) => !okKeys.has(d.key)));
      await deleteDrafts(ready.filter((d) => okKeys.has(d.key) && d.draftId).map((d) => d.draftId!)).catch(() => {});
      qc.invalidateQueries({ queryKey: ["listing-drafts", userId] });
      setResult({ ok: ok.length, failed: failed.map((f) => ({ name: ready[f.index].perfume_name, message: f.message })) });
      qc.invalidateQueries({ queryKey: qk.userListings(userId) });
      qc.invalidateQueries({ queryKey: qk.dashboardListingStats(userId) });
      if (ok.length) track("listing_posted", { count: ok.length, source: "bulk_import" }, { name: "ListingPosted", custom: true, params: { count: ok.length, source: "bulk_import" } });
      if (ok.length) toast.success(`${ok.length} listing${ok.length === 1 ? "" : "s"} are live!`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Import failed. Nothing was lost; try again.");
    } finally {
      setBusy(false);
    }
  }

  async function saveForLater() {
    const unfinished = drafts.filter((d) => draftProblems(d).length > 0);
    if (!unfinished.length) return;
    setBusy(true);
    try {
      await saveDrafts(unfinished);
      const all = await fetchDrafts();
      setDrafts([...drafts.filter((d) => draftProblems(d).length === 0), ...all]);
      qc.invalidateQueries({ queryKey: ["listing-drafts", userId] });
      toast.success(`${unfinished.length} saved as drafts. Come back any time to add photos and publish.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save drafts.");
    } finally {
      setBusy(false);
    }
  }

  async function discardAll() {
    if (!window.confirm("Start over? Rows not yet published will be cleared, including saved drafts.")) return;
    await deleteDrafts(drafts.filter((d) => d.draftId).map((d) => d.draftId!)).catch(() => {});
    qc.invalidateQueries({ queryKey: ["listing-drafts", userId] });
    setDrafts([]);
    setResult(null);
  }

  function downloadTemplate() {
    const url = URL.createObjectURL(new Blob([TEMPLATE_CSV], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url; a.download = "perfume-import-template.csv"; a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="mt-4 md:mt-12">
      <Link href="/dashboard/listings" className="text-sm text-gray-600 underline">← My Listings</Link>
      <h2 className="mt-2 text-lg font-semibold sm:text-2xl">Add many perfumes at once</h2>
      <p className="mt-1 max-w-2xl text-sm text-gray-600">
        Already have your perfumes written down? Paste the list here and we turn it into listings for you. You check everything first. <strong>Nothing goes public until you press Publish.</strong>
      </p>

      {/* Where am I? */}
      <ol className="mt-5 flex flex-wrap gap-2 text-sm" aria-label="Steps">
        {[
          { n: 1, t: "Paste or upload your list" },
          { n: 2, t: "Check it and add photos" },
          { n: 3, t: "Publish" },
        ].map((st) => {
          const now = drafts.length === 0 ? 1 : ready.length === drafts.length ? 3 : 2;
          return (
            <li key={st.n} className={`flex items-center gap-2 rounded-full border px-3 py-1.5 ${st.n === now ? "border-[#1a1a1a] bg-[#1a1a1a] text-white" : "border-black/10 bg-white text-gray-500"}`}>
              <span className="font-semibold">{st.n}</span> {st.t}
            </li>
          );
        })}
      </ol>

      {(drafts.length === 0 || showUpload) && (
        <div className="mt-6 max-w-3xl space-y-4">
          <div className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
            <h3 className="font-semibold">Paste your list</h3>
            <p className="mt-1 text-sm text-gray-600">
              Write <strong>one perfume per line</strong>. Add the name, the size in ml, and the price. Write <em>decant</em> for decants and <em>partial</em> for a used bottle. Copy it from WhatsApp, Facebook or your notes.
            </p>
            <div className="mt-3 rounded-xl bg-[#f8f7f3] p-3 text-xs text-gray-700">
              <p className="font-semibold">Example</p>
              <p className="mt-1 whitespace-pre-line font-mono">{"Dior Sauvage EDP 100ml 12500\nArmaf Club de Nuit Intense partial 70ml 6500\nCreed Aventus decant 5ml 900 10ml 1700"}</p>
            </div>
            <textarea
              value={paste} onChange={(e) => setPaste(e.target.value)} rows={6} aria-label="Your list"
              placeholder={"Dior Sauvage EDP 100ml sealed 12500tk\nArmaf Club de Nuit Intense partial 70ml 6500\nCreed Aventus decant 5ml 900 10ml 1700"}
              className="mt-3 w-full rounded-xl border border-black/10 bg-white p-3 text-base"
            />
            <button type="button" disabled={!paste.trim()} onClick={fromPaste} className="mt-3 min-h-[48px] w-full rounded-xl bg-[#1a1a1a] px-5 text-sm font-semibold text-white disabled:opacity-50 sm:w-auto">
              Turn my list into listings
            </button>
            <p className="mt-2 text-xs text-gray-500">Next you&apos;ll see each perfume on its own card to fix anything we got wrong.</p>
          </div>

          <details className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
            <summary className="cursor-pointer font-semibold">Have it in Excel or Google Sheets instead?</summary>
            <p className="mt-2 text-sm text-gray-600">
              Easiest: select the cells, copy, and paste them into the box above. Or upload the file here (Excel .xlsx or .csv). Columns we understand: brand, name, type, size, price, ml left, decants.
            </p>
            <input ref={fileRef} type="file" accept=".xlsx,.csv,.tsv,.txt" onChange={onFile} className="hidden" />
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" disabled={busy} onClick={() => fileRef.current?.click()} className="min-h-[44px] rounded-xl bg-[#1a1a1a] px-5 text-sm font-medium text-white disabled:opacity-60">
                {busy ? "Reading…" : "Choose file"}
              </button>
              <button type="button" onClick={downloadTemplate} className="min-h-[44px] rounded-xl border border-black/15 px-5 text-sm">Get a sample file to fill in</button>
            </div>
          </details>
        </div>
      )}

      {result && (
        <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <p className="font-semibold">{result.ok} listing{result.ok === 1 ? "" : "s"} published.</p>
          {result.failed.length > 0 && (
            <ul className="mt-2 list-disc pl-5 text-red-700">
              {result.failed.map((f, i) => <li key={i}>{f.name}: {f.message}. It&apos;s still in the table below, fix it and publish again.</li>)}
            </ul>
          )}
          <Link href="/dashboard/listings" className="mt-2 inline-block font-medium underline">See my listings</Link>
        </div>
      )}

      {drafts.length > 0 && (
        <div className="mt-6">
          {!showUpload && (
            <button type="button" onClick={() => setShowUpload(true)} className="mb-3 text-sm font-medium text-[#6b5600] underline">＋ Import more rows</button>
          )}
          <div className="mb-3 rounded-xl border border-black/10 bg-white p-3 text-sm text-gray-700">
            <p className="font-semibold">Check each perfume below</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5 text-xs">
              <li><span className="font-medium text-emerald-700">Green border</span> = ready. <span className="font-medium text-amber-700">Yellow border</span> = something is missing, the card tells you what.</li>
              <li>Tap the <strong>＋ photo</strong> box on a card to add its photo. Or press <strong>Add all photos at once</strong> and pick your photos in the same order as the list.</li>
              <li>Not ready yet? Press <strong>Save for later</strong> and come back any time.</li>
            </ul>
          </div>
          <div className="sticky top-16 z-20 flex flex-wrap items-center gap-3 rounded-xl border border-black/10 bg-white p-3 shadow-md lg:top-4">
            <p className="text-sm">
              <span className="font-semibold">{ready.length}</span> of {drafts.length} ready
              {needPhoto > 0 && <span className="text-amber-700"> · {needPhoto} need a photo</span>}
            </p>
            <input ref={photoRef} type="file" accept="image/*" multiple onChange={assignInOrder} className="hidden" />
            <input ref={rowPhotoRef} type="file" accept="image/*" multiple onChange={rowPhoto} className="hidden" />
            <button type="button" disabled={busy || needPhoto === 0} onClick={() => photoRef.current?.click()} className="min-h-[40px] rounded-lg border border-[#d4af37] bg-[#fffaf0] px-3 text-sm text-[#6b5600] disabled:opacity-50" title="Pick the photos in the same order as your list, first photo goes to the first perfume">
              Add all photos at once
            </button>
            <button type="button" onClick={discardAll} className="text-sm text-gray-500 underline">Start over</button>
            <button type="button" disabled={busy || drafts.length === ready.length} onClick={saveForLater} className="min-h-[40px] rounded-lg border border-black/15 px-3 text-sm disabled:opacity-50" title="Keeps unfinished rows safe so you can finish them later, even on another phone">
              Save {drafts.length - ready.length} for later
            </button>
            <button type="button" disabled={busy || ready.length === 0} onClick={publish} className="ml-auto min-h-[44px] rounded-xl bg-[#1a1a1a] px-5 text-sm font-medium text-white disabled:opacity-50">
              {busy ? "Working…" : `Publish ${ready.length} listing${ready.length === 1 ? "" : "s"}`}
            </button>
          </div>

          <datalist id="import-brands">{knownBrands().map((b) => <option key={b} value={b} />)}</datalist>

          <ul className="mt-4 space-y-3">
            {drafts.map((d, i) => {
              const problems = draftProblems(d);
              return (
                <li key={d.key} className={`rounded-2xl border bg-white p-3 shadow-sm ${problems.length ? "border-amber-300" : "border-emerald-300"}`}>
                  <div className="flex items-start gap-3">
                    <button type="button" onClick={() => { setPhotoRow(d.key); rowPhotoRef.current?.click(); }} aria-label={`Add photo for row ${i + 1}`}
                      className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-[#d4af37]/60 bg-[#fffaf0] text-[11px] text-[#6b5600]">
                      {d.images[0] ? <Image src={d.images[0]} alt="" fill sizes="80px" className="object-cover" /> : "＋ photo"}
                    </button>
                    <div className="grid min-w-0 flex-1 grid-cols-2 gap-2 md:grid-cols-6">
                      <input list="import-brands" className={`${cell} md:col-span-2`} placeholder="Brand" aria-label="Brand" value={d.brand} onChange={(e) => patch(d.key, { brand: e.target.value })} />
                      <input className={`${cell} md:col-span-2`} placeholder="Perfume name" aria-label="Perfume name" value={d.perfume_name} onChange={(e) => patch(d.key, { perfume_name: e.target.value })} />
                      <select className={cell} aria-label="Type" value={d.type} onChange={(e) => patch(d.key, { type: e.target.value as ListingKind })}>
                        <option value="intact">Full bottle</option>
                        <option value="partial">Partial</option>
                        <option value="decant">Decants</option>
                      </select>
                      {d.type === "intact" && <input type="number" inputMode="numeric" className={cell} placeholder="Bottle ml" aria-label="Bottle ml" value={d.bottle_size_ml ?? ""} onChange={(e) => patch(d.key, { bottle_size_ml: e.target.value ? Number(e.target.value) : null })} />}
                      {d.type === "partial" && <input type="number" inputMode="numeric" className={cell} placeholder="ml left" aria-label="ml left" value={d.partial_left_ml ?? ""} onChange={(e) => patch(d.key, { partial_left_ml: e.target.value ? Number(e.target.value) : null })} />}
                      {d.type === "decant" ? (
                        <input className={`${cell} col-span-2 md:col-span-6`} placeholder="Sizes: 5ml:900; 10ml:1700" aria-label="Decant sizes and prices" defaultValue={decantText(d)} key={`${d.key}-dec`}
                          onBlur={(e) => {
                            const opts = [...e.target.value.matchAll(/(\d+(?:\.\d+)?)\s*(?:ml)?\s*[:=\-@x]\s*(\d{1,3}(?:,\d{3})+|\d+)/gi)].map((m) => ({ ml: Number(m[1]), price: Number(m[2].replace(/,/g, "")) }));
                            patch(d.key, { decant_options: opts });
                          }} />
                      ) : (
                        <input type="number" inputMode="numeric" className={cell} placeholder="Price ৳" aria-label="Price" value={d.price ?? ""} onChange={(e) => patch(d.key, { price: e.target.value ? Number(e.target.value) : null })} />
                      )}
                    </div>
                    <button type="button" onClick={() => setDrafts((r) => r.filter((x) => x.key !== d.key))} aria-label={`Remove row ${i + 1}`} className="text-gray-400 hover:text-red-600">✕</button>
                  </div>
                  <p className={`mt-2 text-xs ${problems.length ? "text-amber-700" : "text-emerald-700"}`}>
                    {problems.length ? `Needs: ${problems.join(", ")}` : "Ready to publish"}{d.draftId ? " · saved draft" : ""}
                  </p>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
