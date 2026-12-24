"use client";

import { useState } from "react";

/** A picture served by another shop's website. If it is missing or fails to load, shows our own picture instead. */
export default function ShopImage({ src, fallback, alt }: { src: string | null; fallback: string | null; alt: string }) {
  const [failed, setFailed] = useState<string[]>([]);
  const shown = [src, fallback].find((s): s is string => !!s && !failed.includes(s));
  if (!shown) return <span className="flex h-full items-center justify-center font-serif text-2xl text-black/20" aria-hidden>{alt.charAt(0)}</span>;
  const drop = () => setFailed((f) => [...f, shown]);
  return (
    // Shops are on many hosts, so this skips our image optimiser.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      key={shown} src={shown} alt={alt} loading="lazy" decoding="async" referrerPolicy="no-referrer"
      ref={(el) => { if (el?.complete && el.naturalWidth === 0 && el.currentSrc) drop(); }} // failed before this page's code ran
      onError={drop}
      className="h-full w-full object-contain transition duration-500 group-hover:scale-105"
    />
  );
}
