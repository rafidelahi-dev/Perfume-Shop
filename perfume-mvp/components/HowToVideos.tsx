"use client";

import { useState } from "react";
import Link from "next/link";
import Reveal from "./motion/Reveal";

const TUTORIALS = [
  { id: "sign-up", tab: "Sign up", title: "Create your account", d: "Phone or email, a password and a 6-digit code. Takes under a minute.", who: "Everyone" },
  { id: "find-post", tab: "Find a sell post", title: "Find the perfume you want", d: "Search, filter by decant, partial or full bottle, compare prices, then message the seller.", who: "Buyers" },
  { id: "add-perfume", tab: "Post a perfume", title: "Add a sell post", d: "Pick the type, tap the sizes you sell, set prices and add your WhatsApp number.", who: "Sellers" },
  { id: "bulk-import", tab: "Add many at once", title: "Paste your whole list", d: "Paste your collection, check each card, add photos and publish in one go.", who: "Sellers" },
] as const;

/** Four short how-to videos. Nothing downloads until the visitor presses play (poster is one small image), so it is safe on mobile data. */
export default function HowToVideos() {
  const [i, setI] = useState(0);
  const t = TUTORIALS[i];
  return (
    <section className="px-4 py-14 sm:px-8 sm:py-20">
      <Reveal className="mx-auto max-w-6xl">
        <div className="text-center">
          <p data-reveal className="text-xs font-semibold uppercase tracking-[0.25em] text-[#8a6512]">Learn in 30 seconds</p>
          <h2 data-reveal className="mt-3 font-serif text-3xl text-[#1a1a1a] sm:text-4xl">See exactly where to click</h2>
          <p data-reveal className="mx-auto mt-3 max-w-xl text-[#555]">New here? Pick a short video. Each one walks through the real steps, button by button.</p>
        </div>

        <div data-reveal role="tablist" aria-label="How-to videos" className="mt-8 flex flex-wrap justify-center gap-2">
          {TUTORIALS.map((x, n) => (
            <button
              key={x.id}
              role="tab"
              aria-selected={n === i}
              onClick={() => setI(n)}
              className={`min-h-[44px] rounded-full border px-5 text-sm font-medium transition-colors ${n === i ? "border-[#1a1a1a] bg-[#1a1a1a] text-white" : "border-[#d4af37]/50 bg-white text-[#1a1a1a] hover:bg-[#d4af37]/15"}`}
            >
              {x.tab}
            </button>
          ))}
        </div>

        <div data-reveal className="mt-8 grid items-center gap-8 lg:grid-cols-5">
          <div className="overflow-hidden rounded-2xl border border-black/10 bg-black shadow-2xl lg:col-span-3">
            <video
              key={t.id}
              className="aspect-video w-full"
              controls
              playsInline
              preload="none"
              poster={`/videos/tutorials/${t.id}.jpg`}
              aria-label={`How-to video: ${t.title}`}
            >
              <source src={`/videos/tutorials/${t.id}.mp4`} type="video/mp4" />
            </video>
          </div>
          <div className="lg:col-span-2">
            <span className="rounded-full bg-[#d4af37]/20 px-3 py-1 text-xs font-semibold text-[#8a6512]">For {t.who.toLowerCase()}</span>
            <h3 className="mt-4 font-serif text-2xl text-[#1a1a1a]">{t.title}</h3>
            <p className="mt-2 leading-relaxed text-[#555]">{t.d}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href={t.id === "find-post" ? "/perfumes" : "/signup"} className="rounded-full bg-[#1a1a1a] px-6 py-3 text-sm font-medium text-white hover:bg-black">
                {t.id === "find-post" ? "Browse sell posts" : "Try it now"}
              </Link>
              <Link href="/faq" className="rounded-full border border-[#d4af37] px-6 py-3 text-sm font-medium text-[#1a1a1a] hover:bg-[#d4af37]/15">Read the FAQ</Link>
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
