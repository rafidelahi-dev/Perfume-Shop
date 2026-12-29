"use client";

import { useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { useGSAP } from "@gsap/react";
import { gsap, REDUCED } from "@/components/motion/gsap";
import { L } from "@/lib/lang";
import type { ShelfBottle } from "@/lib/homeStory";

const PER_SHELF = 5;

/** Pinned section: every scroll step puts five more bottles on the next shelf. Without motion the shelf is simply full. */
export default function ShelfStory({ bottles }: { bottles: ShelfBottle[] }) {
  const root = useRef<HTMLElement>(null);
  const shelves = Array.from({ length: Math.ceil(bottles.length / PER_SHELF) }, (_, i) => bottles.slice(i * PER_SHELF, (i + 1) * PER_SHELF));

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(REDUCED, () => {
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: root.current,
            start: "top top",
            end: () => `+=${Math.round(window.innerHeight * shelves.length * 0.6)}`,
            pin: true,
            scrub: 0.4,
            invalidateOnRefresh: true,
          },
        });
        for (const shelf of gsap.utils.toArray<HTMLElement>("[data-shelf]", root.current)) {
          tl.from(shelf.querySelectorAll("[data-item]"), { y: -60, opacity: 0, duration: 0.6, stagger: 0.08, ease: "back.out(1.4)" });
        }
        tl.to({}, { duration: 0.5 }); // hold on the full shelf
      });
    },
    { scope: root }
  );

  if (!bottles.length) return null;

  // Keep the outer div: pinning re-parents the section, and React crashes inserting next to a moved node.
  return (
    <div>
      <section ref={root} className="flex h-[100svh] w-full flex-col items-center justify-center overflow-hidden bg-[#faf6ec] px-4 pt-14 text-center">
        <p className="text-xs font-semibold tracking-[0.25em] text-[#9a7b12]"><L en="YOUR SHELF" bn="আপনার শেলফ" /></p>
        <h2 className="mt-2 font-serif text-3xl font-medium text-[#1a1a1a] sm:text-5xl"><L en="Build your own shelf." bn="নিজের শেলফ বানান।" /></h2>
        <p className="mt-2 max-w-md text-sm text-[#1a1a1a]/70 sm:text-base">
          <L en="Add the perfumes you have, then share your shelf with anyone." bn="আপনার পারফিউমগুলো যোগ করুন, তারপর শেলফটা শেয়ার করুন।" />
        </p>

        <div className="mt-4 w-full max-w-2xl">
          {shelves.map((shelf, i) => (
            <div key={i} data-shelf className="relative mt-2">
              <ul className="grid h-[12svh] grid-cols-5 gap-2 px-2">
                {shelf.map((b) => (
                  <li key={b.src} data-item className="relative">
                    <Link href={`/fragrance/${b.slug}`} prefetch={false} className="absolute inset-0">
                      <Image src={b.src} alt={b.alt} fill sizes="120px" className="object-contain object-bottom drop-shadow-[0_8px_8px_rgba(0,0,0,0.25)]" />
                    </Link>
                  </li>
                ))}
              </ul>
              <div className="h-2 rounded-sm bg-gradient-to-b from-[#b8921c] to-[#7a5f10] shadow-md" aria-hidden="true" />
            </div>
          ))}
        </div>

        <Link href="/dashboard/perfumes" className="mt-5 inline-flex min-h-[48px] items-center justify-center rounded-full bg-[#1a1a1a] px-8 text-sm font-semibold text-white shadow-xl">
          <L en="Start your shelf" bn="আপনার শেলফ শুরু করুন" />
        </Link>
      </section>
    </div>
  );
}
