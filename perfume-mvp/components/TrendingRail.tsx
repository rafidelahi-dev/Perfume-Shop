"use client";

import Image from "next/image";
import Link from "next/link";
import Reveal from "./motion/Reveal";

type Row = {
  id: string;
  brand: string | null;
  perfume_name: string;
  sub_brand?: string | null;
  min_price: number | null;
  representative_images: string[] | null;
};

/** Ranked horizontal rail: big gold numerals, snap-scroll. Deliberately unlike the light card grid above it. */
export default function TrendingRail({ perfumes }: { perfumes: Row[] }) {
  if (!perfumes?.length) return <p className="py-16 text-center text-white/50">No perfumes found for this filter.</p>;

  return (
    <Reveal>
      <div className="-mx-6 flex snap-x snap-mandatory gap-6 overflow-x-auto px-6 pb-6 tab-scroll sm:mx-0 sm:px-0">
      {perfumes.map((p, i) => {
        const img = p.representative_images?.[0] ?? null;
        return (
          <Link
            data-reveal
            key={p.id}
            href={`/perfumes?q=${encodeURIComponent(p.perfume_name)}&brand=${encodeURIComponent(p.brand ?? "")}`}
            className="group relative flex w-[68vw] shrink-0 snap-start flex-col sm:w-[300px]"
          >
            <span className="pointer-events-none absolute -left-1 -top-6 z-10 font-serif text-[88px] font-light leading-none text-[#d4af37] [-webkit-text-stroke:1px_#d4af37] opacity-90 mix-blend-normal">
              {String(i + 1).padStart(2, "0")}
            </span>
            <div className="relative mt-8 aspect-[3/4] overflow-hidden rounded-2xl bg-white/5 ring-1 ring-white/10 transition duration-500 group-hover:ring-[#d4af37]/60">
              {img ? (
                <Image src={img} alt={p.perfume_name} fill sizes="300px" className="object-cover transition-transform duration-700 group-hover:scale-105" />
              ) : null}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-4 pt-16">
                {p.brand && <p className="text-[10px] font-bold uppercase tracking-widest text-[#d4af37]">{p.brand}</p>}
                <h3 className="mt-1 line-clamp-1 font-serif text-lg text-white">{p.perfume_name}</h3>
                {typeof p.min_price === "number" && <p className="text-sm text-white/70">from TK{p.min_price.toFixed(0)}</p>}
              </div>
            </div>
          </Link>
        );
      })}
      </div>
    </Reveal>
  );
}
