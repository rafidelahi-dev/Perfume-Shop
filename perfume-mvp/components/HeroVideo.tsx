"use client";

import { useEffect, useState } from "react";

type NavConn = { saveData?: boolean; effectiveType?: string; type?: string };

/**
 * Remotion hero loop (public/videos/hero.*) plays on Wi-Fi/ethernet only. Mobile data, Save-Data and
 * reduced-motion get the static poster (one ~30KB image) so BD visitors on cellular never pay for video.
 * shortcut: iOS/Firefox hide connection.type, so touch devices without it count as cellular; desktops (fine pointer) count as Wi-Fi unless the API says slow.
 */
export default function HeroVideo() {
  const [mode, setMode] = useState<"poster" | "video">("poster");

  useEffect(() => {
    const c = (navigator as Navigator & { connection?: NavConn }).connection;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const desktop = window.matchMedia("(pointer: fine)").matches;
    const slow = c?.effectiveType ? /^(slow-2g|2g|3g)$/.test(c.effectiveType) : false;
    const onWifi = c?.type ? c.type === "wifi" || c.type === "ethernet" : desktop && !slow;
    setMode(onWifi && !c?.saveData && !reduced ? "video" : "poster");
  }, []);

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
