"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import { gsap, REDUCED } from "./gsap";

/** Counts 0 -> value once visible. Server-rendered text is the final value, so no-JS / reduced-motion stay correct. */
export default function CountUp({ value, suffix = "" }: { value: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(REDUCED, () => {
        const obj = { n: 0 };
        gsap.to(obj, {
          n: value,
          duration: 1.6,
          ease: "power2.out",
          scrollTrigger: { trigger: ref.current, start: "top 95%", once: true },
          onUpdate: () => {
            if (ref.current) ref.current.textContent = Math.round(obj.n) + suffix;
          },
        });
      });
    },
    { scope: ref }
  );

  return (
    <span ref={ref}>
      {value}
      {suffix}
    </span>
  );
}
