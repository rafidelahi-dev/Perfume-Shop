"use client";

import { useRef, type ReactNode } from "react";
import { useGSAP } from "@gsap/react";
import { gsap, REDUCED } from "./gsap";

/** Endless GSAP marquee. Children are rendered twice; the track slides half its width, then loops. Pauses on hover. */
export default function Marquee({ children, seconds = 40 }: { children: ReactNode; seconds?: number }) {
  const track = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add(REDUCED, () => {
      const tween = gsap.to(track.current, { xPercent: -50, duration: seconds, ease: "none", repeat: -1 });
      const el = track.current!;
      const pause = () => tween.pause();
      const play = () => tween.play();
      el.addEventListener("mouseenter", pause);
      el.addEventListener("mouseleave", play);
      return () => {
        el.removeEventListener("mouseenter", pause);
        el.removeEventListener("mouseleave", play);
      };
    });
  });

  return (
    <div className="overflow-hidden">
      <div ref={track} className="flex w-max gap-3 will-change-transform">
        <div className="flex gap-3">{children}</div>
        <div className="flex gap-3" aria-hidden="true">{children}</div>
      </div>
    </div>
  );
}
