"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLang } from "@/lib/lang";

/** A row of cards that slides sideways and settles on a card. Children are <li>s; `--n` in className is how many fit. */
export default function Rail({ label, className, children }: { label: { en: string; bn: string }; className: string; children: React.ReactNode }) {
  const ref = useRef<HTMLUListElement>(null);
  const lang = useLang();
  const [more, setMore] = useState({ back: false, on: false });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const back = el.scrollLeft > 4, on = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
      setMore((m) => (m.back === back && m.on === on ? m : { back, on }));
    };
    const size = new ResizeObserver(update); // also reports once straight away
    size.observe(el);
    el.addEventListener("scroll", update, { passive: true });
    return () => { size.disconnect(); el.removeEventListener("scroll", update); };
  }, []);

  const go = (way: 1 | -1) => ref.current?.scrollBy({ left: way * ref.current.clientWidth * 0.85, behavior: "smooth" });
  const arrow = "absolute top-[35%] z-10 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-black/10 bg-white text-[#1a1a1a] shadow-lg transition duration-300 hover:border-[#d4af37] disabled:pointer-events-none disabled:opacity-0 md:flex";
  return (
    <div className="relative">
      {/* tabIndex: lets the arrow keys slide the row. */}
      <ul ref={ref} tabIndex={0} aria-label={label[lang]} className={`rail -mx-5 px-5 py-1 sm:-mx-6 sm:px-6 ${className}`}>
        {children}
      </ul>
      <button type="button" onClick={() => go(-1)} disabled={!more.back} aria-label={lang === "bn" ? "আগেরগুলো" : "Previous"} className={`${arrow} -left-4`}>
        <ChevronLeft className="h-5 w-5" />
      </button>
      <button type="button" onClick={() => go(1)} disabled={!more.on} aria-label={lang === "bn" ? "পরেরগুলো" : "Next"} className={`${arrow} -right-4`}>
        <ChevronRight className="h-5 w-5" />
      </button>
    </div>
  );
}
