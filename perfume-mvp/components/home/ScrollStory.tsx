"use client";

import { useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { useGSAP } from "@gsap/react";
import { gsap, ScrollTrigger, REDUCED } from "@/components/motion/gsap";
import { L } from "@/lib/lang";
import type { StoryBottles } from "@/lib/homeStory";

const DEC_ML = ["5 ml", "10 ml", "15 ml"];

const SCENE_BG = ["#faf6ec", "#f6eedb", "#f2e5c4", "#e6eeec", "#faf6ec"];

const btnDark = "inline-flex min-h-[48px] items-center justify-center rounded-full bg-[#1a1a1a] px-8 text-sm font-semibold text-white shadow-xl";
const btnGhost = "inline-flex min-h-[48px] items-center justify-center rounded-full border border-[#d4af37] bg-white/60 px-8 text-sm font-medium text-[#1a1a1a] backdrop-blur-sm";

function Cap({ kicker, title, sub }: { kicker: React.ReactNode; title: React.ReactNode; sub: React.ReactNode }) {
  return (
    <>
      <p className="text-xs font-semibold tracking-[0.25em] text-[#9a7b12]">{kicker}</p>
      <h2 className="mt-2 font-serif text-4xl font-medium leading-[1.05] text-[#1a1a1a] sm:text-6xl lg:text-6xl xl:text-7xl">{title}</h2>
      <p className="mx-auto mt-3 max-w-md text-base leading-relaxed text-[#1a1a1a]/70 lg:mx-0 lg:mt-5 lg:text-lg">{sub}</p>
    </>
  );
}

function Buttons() {
  return (
    <div className="mt-5 flex w-full max-w-sm flex-col gap-3 sm:w-auto sm:flex-row lg:mt-8">
      <Link href="/perfumes" className={btnDark}><L en="Browse Sell Posts" bn="সেল পোস্ট দেখুন" /></Link>
      <Link href="/partials" className={btnGhost}><L en="Drop Your Partial" bn="আপনার পার্শিয়াল দিন" /></Link>
    </div>
  );
}

/** Home hero: a pinned scroll story. One bottle turns into three ways to own it, then lands on the sell posts. */
export default function ScrollStory({ bottles: BOTTLES }: { bottles: StoryBottles }) {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      ScrollTrigger.config({ ignoreMobileResize: true }); // phone address bar must not restart the pin
      const mm = gsap.matchMedia();
      mm.add(REDUCED, () => {
        const q = gsap.utils.selector(root.current!);
        const [c0, c1, c2, c3, c4] = q("[data-cap]");
        const [nFull, nHalf, nFive] = q("[data-num]");
        const [A, B, C, D] = q("[data-bottle]");
        const dec = q("[data-dec]");
        const bright = q("[data-bright]");
        const bar = q("[data-bar]");

        gsap.from(A, { y: 80, opacity: 0, duration: 1.1, ease: "power3.out" });
        gsap.from(c0, { y: 40, opacity: 0, duration: 1, delay: 0.15, ease: "power3.out" });

        const tl = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: root.current,
            start: "top top",
            end: () => `+=${Math.round(window.innerHeight * 5)}`,
            pin: true,
            scrub: 0.6,
            anticipatePin: 1,
            invalidateOnRefresh: true,
            onUpdate: (self) => gsap.set(bar, { scaleY: self.progress }),
          },
        });

        // scene 1: full bottle
        tl.to(c0, { opacity: 0, y: -40, duration: 0.5 }, 0.3)
          .to(A, { opacity: 0, scale: 0.8, rotate: -10, yPercent: -10, duration: 0.7 }, 0.4)
          .to(root.current, { backgroundColor: SCENE_BG[1], duration: 0.7 }, 0.4)
          .fromTo(B, { opacity: 0, scale: 0.8, rotate: 10, yPercent: 14 }, { opacity: 1, scale: 1, rotate: 0, yPercent: 0, duration: 0.8 }, 0.8)
          .fromTo(nFull, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.8 }, 0.8)
          .fromTo(c1, { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.5 }, 1.2)
          // scene 2: partial
          .to(c1, { opacity: 0, y: -40, duration: 0.4 }, 2.1)
          .to(B, { opacity: 0, scale: 0.8, rotate: -10, yPercent: -10, duration: 0.6 }, 2.1)
          .to(nFull, { opacity: 0, scale: 1.4, duration: 0.6 }, 2.1)
          .to(root.current, { backgroundColor: SCENE_BG[2], duration: 0.6 }, 2.1)
          .fromTo(C, { opacity: 0, scale: 0.8, rotate: 10, yPercent: 14 }, { opacity: 1, scale: 1, rotate: 0, yPercent: 0, duration: 0.7 }, 2.6)
          .fromTo(nHalf, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.7 }, 2.6)
          .fromTo(bright, { clipPath: "inset(0% 0 0 0)" }, { clipPath: "inset(48% 0 0 0)", duration: 0.9 }, 3.0)
          .fromTo(c2, { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.5 }, 3.0)
          // scene 3: decants
          .to(c2, { opacity: 0, y: -40, duration: 0.4 }, 4.1)
          .to(C, { opacity: 0, scale: 0.7, yPercent: -10, duration: 0.6 }, 4.1)
          .to(nHalf, { opacity: 0, scale: 1.4, duration: 0.6 }, 4.1)
          .to(root.current, { backgroundColor: SCENE_BG[3], duration: 0.6 }, 4.1)
          .set(D, { opacity: 1 }, 4.5)
          .fromTo(dec, { opacity: 0, yPercent: 40, scale: 0.6 }, { opacity: 1, yPercent: 0, scale: 1, duration: 0.6, stagger: 0.18 }, 4.6)
          .fromTo(nFive, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.7 }, 4.6)
          .fromTo(c3, { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.5 }, 5.0)
          // scene 4: land on the sell posts
          .to(c3, { opacity: 0, y: -40, duration: 0.4 }, 6.0)
          .to(dec, { yPercent: -12, scale: 0.9, duration: 0.7, stagger: 0.1 }, 6.0)
          .to(nFive, { opacity: 0, scale: 1.4, duration: 0.6 }, 6.0)
          .to(root.current, { backgroundColor: SCENE_BG[4], duration: 0.6 }, 6.0)
          .fromTo(c4, { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.6 }, 6.5)
          .to({}, { duration: 0.8 }); // hold on the last scene

        return () => {
          tl.scrollTrigger?.kill();
          tl.kill();
        };
      });
    },
    { scope: root }
  );

  // Keep the outer div: pinning re-parents the section, and React crashes inserting next to a moved node.
  return (
    <div>
      <section
        ref={root}
        aria-label="Cloud PerfumeBD"
        className="relative h-[100svh] w-full overflow-hidden"
        style={{ backgroundColor: SCENE_BG[0] }}
      >
        {/* warm light behind the bottle */}
        <div className="pointer-events-none absolute left-1/2 top-[34svh] h-[70vw] max-h-[620px] w-[70vw] max-w-[620px] lg:left-[74%] lg:top-[50svh] lg:h-[46vw] lg:w-[46vw] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white blur-[70px]" />

        {/* big ghost numerals: 100 / 50 / 5 ml */}
        {["100", "53", "5"].map((n) => (
          <div key={n} data-num className="pointer-events-none absolute inset-x-0 top-[12svh] flex justify-center opacity-0 lg:left-auto lg:right-0 lg:top-[20svh] lg:w-[50vw]" aria-hidden="true">
            <span className="font-serif text-[min(62vw,380px)] font-light italic lg:text-[min(24vw,420px)] leading-none text-[#d4af37]/40">
              {n}
              <span className="ml-1 text-[0.25em] not-italic text-[#d4af37]/60">ml</span>
            </span>
          </div>
        ))}

        {/* bottles: on phones they fill what the tallest caption (335px) leaves, so no gap and no overlap */}
        <div className="pointer-events-none absolute inset-x-0 top-[72px] bottom-[335px] sm:bottom-[390px] [--dw:min(26vw,130px)] [--gap:min(31vw,180px)] lg:left-auto lg:right-0 lg:bottom-auto lg:top-[15svh] lg:h-[72svh] lg:w-[50vw] lg:[--dw:min(12vw,190px)] lg:[--gap:min(14vw,230px)]">
          <div data-bottle className="absolute inset-0 mx-auto w-[min(62vw,300px)] lg:w-[min(30vw,460px)]">
            <Image src={BOTTLES.hero.src} alt={BOTTLES.hero.alt} fill priority sizes="300px" className="object-contain drop-shadow-[0_30px_40px_rgba(0,0,0,0.3)]" />
          </div>
          <div data-bottle className="absolute inset-0 mx-auto w-[min(62vw,300px)] lg:w-[min(30vw,460px)] opacity-0">
            <Image src={BOTTLES.full.src} alt={BOTTLES.full.alt} fill sizes="300px" className="object-contain drop-shadow-[0_30px_40px_rgba(0,0,0,0.3)]" />
          </div>
          <div data-bottle className="absolute inset-0 mx-auto w-[min(62vw,300px)] lg:w-[min(30vw,460px)] opacity-0">
            <Image src={BOTTLES.part.src} alt="" fill sizes="460px" className="object-contain opacity-25 grayscale" />
            <div data-bright className="absolute inset-0">
              <Image src={BOTTLES.part.src} alt={BOTTLES.part.alt} fill sizes="300px" className="object-contain drop-shadow-[0_30px_40px_rgba(0,0,0,0.3)]" />
            </div>
          </div>
          <div data-bottle className="absolute inset-0 opacity-0">
            {BOTTLES.dec.map((b, i) => (
              <div
                key={b.src}
                data-dec
                className="absolute bottom-[14%] h-[64%] lg:h-[52%] opacity-0"
                style={{ left: `calc(50% + ${i - 1} * var(--gap))`, width: "var(--dw)", marginLeft: "calc(var(--dw) / -2)" }}
              >
                <Image src={b.src} alt={b.alt} fill sizes="190px" className="object-contain drop-shadow-[0_18px_24px_rgba(0,0,0,0.3)]" />
                <span className="absolute -bottom-7 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-[#d4af37] bg-white/70 px-3 py-0.5 text-xs font-medium text-[#1a1a1a]">{DEC_ML[i]}</span>
              </div>
            ))}
          </div>
        </div>

        {/* captions */}
        <div className="absolute inset-x-0 bottom-0 h-[38svh] px-6 pb-7 text-center sm:h-[34svh] lg:inset-y-0 lg:left-[7vw] lg:right-auto lg:h-full lg:w-[42vw] lg:px-0 lg:pb-0 lg:text-left">
          <div data-cap className="absolute inset-x-6 bottom-7 flex flex-col items-center lg:inset-x-0 lg:inset-y-0 lg:items-start lg:justify-center">
            <h1 className="font-serif text-[2.6rem] font-light leading-[1.05] text-[#1a1a1a] sm:text-7xl lg:text-7xl xl:text-8xl">
              <L en="Discover Your" bn="খুঁজে নিন আপনার" />
              <span className="block italic text-[#b8921c]">
                <L en="Signature Scent" bn="নিজের সুগন্ধ" />
              </span>
            </h1>
            <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[#1a1a1a]/70 sm:text-base lg:mx-0 lg:mt-6 lg:text-lg">
              <L
                en="Bangladesh's community marketplace. Every sell post in one place: full bottles, partials and decants."
                bn="বাংলাদেশের কমিউনিটি মার্কেটপ্লেস। সব সেল পোস্ট এক জায়গায়: পুরো বোতল, আংশিক ও ডিক্যান্ট।"
              />
            </p>
            <Buttons />
          </div>

          <div data-cap className="absolute inset-x-6 bottom-7 flex flex-col items-center opacity-0 lg:inset-x-0 lg:inset-y-0 lg:items-start lg:justify-center">
            <Cap
              kicker={<L en="FULL BOTTLE" bn="পুরো বোতল" />}
              title={<L en="Sealed. Genuine. Yours." bn="সিল করা। আসল। আপনার।" />}
              sub={<L en="Buy a whole bottle from sellers across Bangladesh." bn="সারা বাংলাদেশের বিক্রেতাদের কাছ থেকে পুরো বোতল কিনুন।" />}
            />
            <Buttons />
          </div>
          <div data-cap className="absolute inset-x-6 bottom-7 flex flex-col items-center opacity-0 lg:inset-x-0 lg:inset-y-0 lg:items-start lg:justify-center">
            <Cap
              kicker={<L en="PARTIAL" bn="আংশিক বোতল" />}
              title={<L en="Only the part you need." bn="যতটুকু দরকার, ততটুকুই।" />}
              sub={<L en="Buy what is left in someone's bottle, or sell the rest of yours." bn="কারও বোতলের বাকি অংশ কিনুন, অথবা আপনারটা বিক্রি করুন।" />}
            />
            <Buttons />
          </div>
          <div data-cap className="absolute inset-x-6 bottom-7 flex flex-col items-center opacity-0 lg:inset-x-0 lg:inset-y-0 lg:items-start lg:justify-center">
            <Cap
              kicker={<L en="DECANT" bn="ডিক্যান্ট" />}
              title={<L en="Try before you commit." bn="কেনার আগে চেখে দেখুন।" />}
              sub={<L en="Small 5, 10 and 15 ml sprays of the real thing." bn="আসল পারফিউমের ছোট ৫, ১০ ও ১৫ মিলি স্প্রে।" />}
            />
            <Buttons />
          </div>
          <div data-cap className="absolute inset-x-6 bottom-7 flex flex-col items-center opacity-0 lg:inset-x-0 lg:inset-y-0 lg:items-start lg:justify-center">
            <Cap
              kicker={<L en="ALL IN ONE PLACE" bn="সব এক জায়গায়" />}
              title={<L en="Every sell post. Real prices." bn="সব সেল পোস্ট। আসল দাম।" />}
              sub={<L en="Compare sellers and know what is worth your money." bn="বিক্রেতাদের তুলনা করুন, বুঝে নিন কোনটা টাকার মূল্য দেয়।" />}
            />
            <Buttons />
          </div>
        </div>

        {/* progress */}
        <div className="pointer-events-none absolute right-3 top-1/2 h-24 w-[3px] -translate-y-1/2 rounded bg-black/10" aria-hidden="true">
          <div data-bar className="h-full origin-top scale-y-0 rounded bg-[#d4af37]" />
        </div>
      </section>
    </div>
  );
}
