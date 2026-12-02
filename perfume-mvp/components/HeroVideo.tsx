"use client";

import { useEffect, useState } from "react";
import HeroCarousel from "./HeroCarousel";

type NavConn = { saveData?: boolean; effectiveType?: string };

/**
 * Remotion-rendered hero loop (public/videos/hero.*). Falls back to the image carousel on
 * Save-Data / 2g-3g / reduced-motion so BD mobile users never pay for video they can't stream.
 */
export default function HeroVideo() {
  const [mode, setMode] = useState<"poster" | "video" | "carousel">("poster");

  useEffect(() => {
    const c = (navigator as Navigator & { connection?: NavConn }).connection;
    const slow = c?.saveData || (c?.effectiveType ? /^(slow-2g|2g|3g)$/.test(c.effectiveType) : false);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setMode(slow || reduced ? "carousel" : "video");
  }, []);

  if (mode === "carousel") return <HeroCarousel />;

  return (
    <div className="absolute inset-0 z-0">
      <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: "url('/videos/hero-poster.webp')" }} />
      {mode === "video" && (
        <video
          className="absolute inset-0 h-full w-full object-cover"
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          poster="/videos/hero-poster.webp"
          aria-hidden="true"
        >
          <source src="/videos/hero.webm" type="video/webm" />
          <source src="/videos/hero.mp4" type="video/mp4" />
        </video>
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-[#f8f7f3]/60 via-[#f8f7f3]/40 to-[#f8f7f3]" />
      <div className="absolute inset-0 bg-white/20" />
    </div>
  );
}
