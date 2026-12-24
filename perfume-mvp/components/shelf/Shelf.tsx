"use client";

import Image from "next/image";
import Link from "next/link";
import { X } from "lucide-react";
import type { ShelfItem } from "@/lib/shelf";

type Props = { items: ShelfItem[]; onRemove?: (item: ShelfItem) => void; onEdit?: (item: ShelfItem) => void };

/** Bottles standing on lit wooden shelves. The wood is the background, so it runs the full width even on a half-filled row. */
export default function Shelf({ items, onRemove, onEdit }: Props) {
  return (
    <ul className="shelf">
      {items.map((it, i) => {
        const bottle = (
          <>
            <span className={it.ownPhoto ? "shelf-photo" : "shelf-bottle"}>
              {it.image
                ? <Image src={it.image} alt={`${it.brand} ${it.name}`} fill priority={i < 6} sizes="(max-width: 640px) 30vw, 180px" className={it.ownPhoto ? "object-cover" : "object-contain object-bottom"} />
                : <span className="flex h-full items-end justify-center pb-6 font-serif text-4xl text-[#8a6d00]/50" aria-hidden>{it.name.charAt(0)}</span>}
            </span>
            <span className="shelf-label">
              <span className="block truncate text-[0.625rem] uppercase tracking-wider text-[#e3c878] sm:text-xs">{it.brand}</span>
              <span className="line-clamp-2 text-xs font-medium leading-tight text-[#fbf3e2] sm:text-sm">{it.name}</span>
            </span>
          </>
        );
        return (
          <li key={it.id} className="group" style={{ animationDelay: `${Math.min(i, 14) * 45}ms` }}>
            {it.slug ? <Link href={`/fragrance/${it.slug}`} className="shelf-cell">{bottle}</Link> : <span className="shelf-cell">{bottle}</span>}
            {onRemove && (
              <button
                type="button" onClick={() => onRemove(it)} aria-label={`Remove ${it.brand} ${it.name}`}
                className="absolute right-0 top-0 z-10 flex h-11 w-11 items-start justify-end p-1.5"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90 text-[#1a1a1a] shadow hover:bg-red-600 hover:text-white"><X className="h-3.5 w-3.5" /></span>
              </button>
            )}
            {onEdit && !it.slug && (
              <button type="button" onClick={() => onEdit(it)} className="absolute left-0 top-0 z-10 min-h-11 px-2 text-xs font-medium text-[#1a1a1a] underline">Edit</button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
