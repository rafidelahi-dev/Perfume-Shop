"use client";

import { useRef, type ReactNode } from "react";
import { useGSAP } from "@gsap/react";
import { gsap, REDUCED } from "./gsap";

/** Fades/slides in every `[data-reveal]` descendant (staggered) when scrolled into view. */
export default function Reveal({ children, className, y = 36 }: { children: ReactNode; className?: string; y?: number }) {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(REDUCED, () => {
        const items = gsap.utils.toArray<HTMLElement>("[data-reveal]", ref.current);
        if (!items.length) return;
        // fromTo (explicit end state): gsap.from reads the *current* style as its end value, which a StrictMode re-run can leave at opacity 0.
        gsap.fromTo(items, { y, opacity: 0 }, {
          y: 0,
          opacity: 1,
          clearProps: "transform,opacity",
          duration: 0.9,
          ease: "power3.out",
          stagger: 0.12,
          scrollTrigger: { trigger: ref.current, start: "top 85%", once: true },
        });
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
