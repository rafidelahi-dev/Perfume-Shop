"use client";

import { useRef, type ReactNode } from "react";
import { useGSAP } from "@gsap/react";
import { gsap, REDUCED } from "./gsap";

/** Page-load entrance: each `[data-hero]` child rises in with a stagger. */
export default function HeroIntro({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(REDUCED, () => {
        gsap.fromTo("[data-hero]", { y: 40, opacity: 0 }, { y: 0, opacity: 1, clearProps: "transform,opacity", duration: 1, ease: "power3.out", stagger: 0.15, delay: 0.1 });
      });
    },
    { scope: ref }
  );

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
