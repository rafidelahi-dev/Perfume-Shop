"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronsUpDown } from "lucide-react";
import { track } from "@/lib/analytics";

export type DialOption = { ml: number; price: number };

const ROW = 38; // px per wheel row (also the pill height)
const MOVE_THRESHOLD = 6; // px of travel before a press counts as a drag, not a tap
const fmt = (n: number) => `৳${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

/**
 * Decant price + size picker for a card. Shows the cheapest size first; press the size pill and slide
 * up/down like a dial to pick another size, the price follows your thumb live and sticks on release.
 * A quick tap opens the wheel so you can tap a size instead. Arrow keys work too.
 * Must sit OUTSIDE the card's link (stretched-link pattern), so pressing it never navigates.
 */
export default function DecantDial({ options }: { options: DialOption[] }) {
  const opts = useMemo(() => [...options].sort((a, b) => a.ml - b.ml), [options]);
  const n = opts.length;
  const [idx, setIdx] = useState(0);
  const [frac, setFrac] = useState<number | null>(null); // live position while dragging
  const [sticky, setSticky] = useState(false); // wheel left open after a tap
  const drag = useRef<{ y: number; start: number; moved: boolean } | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const lastTick = useRef(0);
  const [dragging, setDragging] = useState(false);
  const [mounted, setMounted] = useState(false); // wheel stays in the DOM briefly so it can fade out
  const [entered, setEntered] = useState(false);
  const settleTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const live = frac ?? idx;
  const shown = opts[Math.max(0, Math.min(n - 1, Math.round(live)))];
  const open = frac !== null || sticky;

  useEffect(() => {
    if (open) {
      setMounted(true);
      const r = requestAnimationFrame(() => setEntered(true));
      return () => cancelAnimationFrame(r);
    }
    setEntered(false);
    const t = setTimeout(() => setMounted(false), 220);
    return () => clearTimeout(t);
  }, [open]);

  useEffect(() => () => clearTimeout(settleTimer.current), []);

  useEffect(() => {
    if (!sticky) return;
    const out = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setSticky(false); };
    document.addEventListener("pointerdown", out);
    return () => document.removeEventListener("pointerdown", out);
  }, [sticky]);

  const clamp = (v: number) => Math.max(0, Math.min(n - 1, v));

  /** Glide the wheel onto size `r`, then commit it and close. */
  function settleTo(r: number) {
    setDragging(false);
    setFrac(r);
    clearTimeout(settleTimer.current);
    settleTimer.current = setTimeout(() => { setIdx(r); setFrac(null); setSticky(false); }, 260);
    if (r !== idx) track("select_decant_size", { ml: opts[r].ml });
  }

  function down(e: React.PointerEvent) {
    clearTimeout(settleTimer.current);
    drag.current = { y: e.clientY, start: idx, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    const dy = d.y - e.clientY; // thumb up => later (bigger) sizes, like scrolling a list
    if (!d.moved && Math.abs(dy) < MOVE_THRESHOLD) return;
    d.moved = true;
    setDragging(true);
    const f = clamp(d.start + dy / ROW);
    setFrac(f);
    const r = Math.round(f);
    if (r !== lastTick.current) { lastTick.current = r; navigator.vibrate?.(6); }
  }
  function up(e: React.PointerEvent) {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.moved && frac !== null) { settleTo(Math.round(frac)); return; }
    if (!sticky) { setSticky(true); return; }
    // tap while the wheel is open: pick the row under the finger (wheel centre = pill centre)
    const rect = root.current!.getBoundingClientRect();
    const rows = Math.round((e.clientY - (rect.top + rect.height / 2)) / ROW);
    settleTo(clamp(idx + rows));
  }
  function key(e: React.KeyboardEvent) {
    if (e.key === "ArrowUp" || e.key === "ArrowRight") { e.preventDefault(); setIdx((i) => clamp(i + 1)); }
    else if (e.key === "ArrowDown" || e.key === "ArrowLeft") { e.preventDefault(); setIdx((i) => clamp(i - 1)); }
    else if (e.key === "Escape") setSticky(false);
  }

  const ppm = shown.price / shown.ml;

  return (
    <div className="relative z-20 mt-2 pointer-events-none">
      <p key={shown.ml} className="price-pop text-lg font-bold tabular-nums text-[#1a1a1a]">{fmt(shown.price)}</p>
      <p className="text-xs text-[#8a6d00] tabular-nums">≈ ৳{ppm.toFixed(0)}/ml</p>

      {n === 1 ? (
        <span className="mt-2 inline-flex h-8 items-center rounded-full border border-[#d4af37]/50 bg-[#fffaf2] px-3 text-xs font-semibold text-[#6b5600]">{shown.ml} ml</span>
      ) : (
        <>
          <div
            ref={root}
            role="spinbutton"
            tabIndex={0}
            aria-label="Decant size"
            aria-valuemin={opts[0].ml}
            aria-valuemax={opts[n - 1].ml}
            aria-valuenow={shown.ml}
            aria-valuetext={`${shown.ml} ml, ${fmt(shown.price)}`}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={() => { drag.current = null; setDragging(false); setFrac(null); }}
            onKeyDown={key}
            onContextMenu={(e) => e.preventDefault()}
            className="pointer-events-auto relative mt-2 select-none rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[#d4af37]"
            style={{ height: ROW, touchAction: "none", WebkitTouchCallout: "none", cursor: "ns-resize" }}
          >
            <div className="flex h-full items-center justify-between rounded-full border border-[#d4af37]/60 bg-[#fffaf2] pl-4 pr-3 text-sm font-semibold text-[#6b5600]">
              <span key={shown.ml} className="price-pop tabular-nums">{shown.ml} ml</span>
              <ChevronsUpDown className="h-4 w-4 text-[#d4af37]" aria-hidden="true" />
            </div>

            {mounted && (
              <div
                className="absolute inset-x-0 z-30 overflow-hidden rounded-2xl border border-[#d4af37]/50 bg-[#1a1a1a]/95 shadow-2xl backdrop-blur"
                style={{ top: -ROW, height: ROW * 3, opacity: entered ? 1 : 0, transform: entered ? "scale(1)" : "scale(.92)", transformOrigin: "center", transition: "opacity .2s ease-out, transform .22s cubic-bezier(.22,1,.36,1)" }}
              >
                <div className="pointer-events-none absolute inset-x-1.5 rounded-xl border border-[#d4af37]/70 bg-[#d4af37]/10" style={{ top: ROW, height: ROW }} />
                {opts.map((o, i) => {
                  const d = i - live;
                  if (Math.abs(d) > 1.7) return null;
                  const a = Math.abs(d);
                  return (
                    <div
                      key={o.ml}
                      className="absolute inset-x-0 flex items-center justify-between px-4 text-sm font-semibold tabular-nums"
                      style={{
                        top: ROW + d * ROW, // row i sits d rows below the centre line
                        height: ROW,
                        opacity: Math.max(0.15, 1 - a * 0.55),
                        transform: `scale(${1 - Math.min(0.3, a * 0.16)})`,
                        color: a < 0.5 ? "#f3dc8a" : "#ffffff",
                        transition: dragging ? "none" : "top .24s cubic-bezier(.22,1,.36,1), opacity .24s ease-out, transform .24s cubic-bezier(.22,1,.36,1), color .2s",
                      }}
                    >
                      <span>{o.ml} ml</span>
                      <span className="text-xs font-medium opacity-80">{fmt(o.price)}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          <p className="mt-1 text-[10px] leading-none text-gray-400">{n} sizes · slide to change</p>
        </>
      )}
    </div>
  );
}
