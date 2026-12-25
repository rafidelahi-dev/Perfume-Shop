"use client";

import Image from "next/image";
import Link from "next/link";
import { X } from "lucide-react";
import type { ShelfItem } from "@/lib/shelf";

type Props = { items: ShelfItem[]; onRemove?: (item: ShelfItem) => void; onEdit?: (item: ShelfItem) => void };

/** Bottles on lit stone ledges. The wall and ledges are the background, so they run the full width even on a half-filled row. */
export default function Shelf({ items, onRemove, onEdit }: Props) {
  return (
    <ul className="shelf">
      {items.map((it, i) => {
        const bottle = (
          <>
            <span className={it.ownPhoto ? "shelf-photo" : "shelf-bottle"} style={{ animationDelay: `${Math.min(i, 14) * 40}ms` }}>
              {it.image
                ? <Image src={it.image} alt={`${it.brand} ${it.name}`} fill priority={i < 6} sizes="(max-width: 640px) 30vw, 200px" className={it.ownPhoto ? "object-cover" : "object-contain object-bottom"} />
                : <span className="flex h-full items-end justify-center font-serif text-5xl leading-none text-[#5c5146]/50" aria-hidden>{it.name.charAt(0)}</span>}
            </span>
            <span className="shelf-label">
              <span className="line-clamp-2 pb-0.5 font-serif text-base font-semibold leading-[1.1] text-[#2b2520] sm:text-lg sm:leading-[1.1]">{it.name}</span>
              <span className="block truncate text-xs text-[#5c5146]">{it.brand}</span>
            </span>
          </>
        );
        return (
          <li key={it.id}>
            {it.slug ? <Link href={`/fragrance/${it.slug}`} className="shelf-cell">{bottle}</Link> : <span className="shelf-cell">{bottle}</span>}
            {onRemove && (
              <button
                type="button" onClick={() => onRemove(it)} aria-label={`Remove ${it.brand} ${it.name}`}
                className="absolute right-0 top-1 z-10 flex h-11 w-11 items-center justify-center"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#2b2520] text-white transition-colors hover:bg-red-700"><X className="h-4 w-4" /></span>
              </button>
            )}
            {onEdit && !it.slug && (
              <button type="button" onClick={() => onEdit(it)} className="absolute left-0 top-1 z-10 min-h-11 px-3 text-xs font-medium text-[#2b2520] underline">Edit</button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
