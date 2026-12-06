import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Reveal from "@/components/motion/Reveal";
import Image from "next/image";
import Link from "next/link";

export const metadata: Metadata = {
  title: "About Cloud PerfumeBD — Bangladesh's Fragrance Community",
  description:
    "Learn about Cloud PerfumeBD — the community-driven perfume marketplace making genuine fragrances accessible, transparent, and enjoyable for everyone in Bangladesh.",
  alternates: { canonical: "https://www.cloudperfumebd.com/about" },
};

const PILLARS = [
  { n: "01", t: "Accessibility", d: "Buy or sell decants, partials and full bottles at fair, community-driven prices." },
  { n: "02", t: "Discovery", d: "Explore hundreds of authentic fragrances with detailed notes, reviews and photos." },
  { n: "03", t: "Transparency", d: "Every seller gives a way to reach them (WhatsApp, Facebook or phone), so you can confirm details before you buy. Be wary of anyone who hides their contact or doesn't reply." },
  { n: "04", t: "Accountability", d: "Review and rate sellers. Those who give better service and quality rise, so everyone gets a fair chance based on performance." },
];

const STATS = [
  { v: "Decants", d: "Try before you commit" },
  { v: "Partials", d: "Great bottles, fair prices" },
  { v: "Full bottles", d: "From real collectors" },
];

export default function AboutPage() {
  return (
    <>
      <Header />

      {/* HERO */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#f3ead0] to-[#f8f7f3] px-6 pb-24 pt-36 text-center">
        <div className="pointer-events-none absolute left-1/2 top-0 h-[480px] w-[480px] -translate-x-1/2 rounded-full bg-[#d4af37]/25 blur-[120px]" />
        <Reveal className="relative mx-auto max-w-3xl">
          <p data-reveal className="text-xs font-semibold uppercase tracking-[0.3em] text-[#d4af37]">About us</p>
          <h1 data-reveal className="mt-5 font-serif text-5xl font-light leading-tight text-[#1a1a1a] sm:text-7xl">
            Perfume is meant <span className="italic text-[#d4af37]">to be shared</span>
          </h1>
          <p data-reveal className="mx-auto mt-6 max-w-2xl text-lg font-light leading-relaxed text-[#444]">
            Cloud PerfumeBD is a fragrance marketplace built for collectors, connoisseurs and curious explorers in Bangladesh.
            Discover, share and trade perfumes with confidence.
          </p>
        </Reveal>
      </section>

      <div className="bg-[#f8f7f3]">
        {/* IMAGE + STATS, overlapping the hero */}
        <div className="mx-auto -mt-12 max-w-5xl px-6">
          <div className="relative h-64 overflow-hidden rounded-3xl shadow-2xl ring-1 ring-black/5 sm:h-80">
            <Image src="/About/bangladesh.webp" alt="Perfume bottles" fill sizes="(min-width: 1024px) 1024px, 100vw" className="object-cover" priority />
          </div>
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {STATS.map((s) => (
              <div key={s.v} className="rounded-2xl border border-black/5 bg-white p-5 text-center shadow-sm">
                <p className="font-serif text-2xl text-[#1a1a1a]">{s.v}</p>
                <p className="mt-1 text-sm text-[#666]">{s.d}</p>
              </div>
            ))}
          </div>
        </div>

        {/* PURPOSE */}
        <section className="mx-auto max-w-3xl px-6 py-20 text-center">
          <Reveal>
            <h2 data-reveal className="font-serif text-3xl text-[#1a1a1a] sm:text-4xl">Our purpose</h2>
            <p data-reveal className="mt-6 text-lg font-light leading-relaxed text-[#444]">
              We exist to make every kind of fragrance accessible, transparent and enjoyable. We remove the exhaustion of
              hunting for perfume and decant sellers, and the wild price differences that come with it.
            </p>
          </Reveal>
        </section>

        {/* PILLARS */}
        <section className="mx-auto max-w-6xl px-6 pb-20">
          <Reveal className="grid gap-5 sm:grid-cols-2">
            {PILLARS.map((p) => (
              <div data-reveal key={p.n} className="rounded-3xl border border-black/5 bg-white p-8 shadow-sm transition-shadow hover:shadow-lg">
                <span className="font-serif text-4xl text-[#d4af37]">{p.n}</span>
                <h3 className="mt-4 text-xl font-semibold text-[#1a1a1a]">{p.t}</h3>
                <p className="mt-2 leading-relaxed text-[#555]">{p.d}</p>
              </div>
            ))}
          </Reveal>
        </section>

        {/* VISION + FOUNDER */}
        <section className="bg-[#14110c] px-6 py-20">
          <Reveal className="mx-auto grid max-w-5xl gap-12 md:grid-cols-2">
            <div data-reveal>
              <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#d4af37]">Our vision</p>
              <p className="mt-4 font-serif text-2xl font-light leading-snug text-white">
                To become Bangladesh&apos;s largest fragrance discovery platform, empowering everyone to explore new scents,
                share their collections and connect with the wider community.
              </p>
            </div>
            <div data-reveal className="border-t border-white/10 pt-8 md:border-l md:border-t-0 md:pl-12 md:pt-0">
              <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#d4af37]">Founder&apos;s note</p>
              <p className="mt-4 font-light leading-relaxed text-white/70">
                Many collectors own bottles that sit untouched, beautiful scents waiting to be appreciated. Cloud PerfumeBD exists to
                give those fragrances new life and to help people find their signature scent with confidence.
              </p>
            </div>
          </Reveal>
        </section>

        {/* CTA */}
        <section className="px-6 py-20 text-center">
          <Reveal className="mx-auto max-w-xl">
            <h2 data-reveal className="font-serif text-3xl text-[#1a1a1a] sm:text-4xl">Join the fragrance community</h2>
            <p data-reveal className="mt-4 text-[#555]">Explore new scents, share your collection and connect with perfume lovers across Bangladesh.</p>
            <div data-reveal className="mt-8 flex flex-wrap justify-center gap-3">
              <Link href="/perfumes" className="rounded-full bg-[#1a1a1a] px-8 py-3 text-sm font-medium text-white hover:bg-black">Browse sell posts</Link>
              <Link href="/signup" className="rounded-full border border-[#d4af37] px-8 py-3 text-sm font-medium text-[#1a1a1a] hover:bg-[#d4af37]">Start selling</Link>
            </div>
          </Reveal>
        </section>
      </div>

      <Footer />
    </>
  );
}
