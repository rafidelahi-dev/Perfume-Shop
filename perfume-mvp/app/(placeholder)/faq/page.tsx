import type { Metadata } from "next";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { FAQ } from "@/lib/faq";
import { jsonLd } from "@/lib/jsonLd";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "FAQ — Buying, Selling and Decants in Bangladesh | Cloud PerfumeBD",
  description:
    "Answers to common questions about buying and selling perfumes, decants and partials on Cloud PerfumeBD: how it works, safety, pricing and your account.",
  alternates: { canonical: `${SITE_URL}/faq` },
};

const schema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ.flatMap((g) =>
    g.items.map((i) => ({ "@type": "Question", name: i.q, acceptedAnswer: { "@type": "Answer", text: i.a } }))
  ),
};

export default function FaqPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(schema) }} />
      <Header />
      <main className="mx-auto max-w-3xl px-6 pt-28 pb-20">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#d4af37]">Help</p>
        <h1 className="mt-3 font-serif text-4xl text-[#1a1a1a] sm:text-5xl">Frequently asked questions</h1>
        <p className="mt-4 text-[#555]">
          Quick answers about buying, selling and decants. Can&apos;t find yours? <Link href="/help-center" className="underline underline-offset-2 hover:text-[#d4af37]">Ask us</Link>.
        </p>

        <div className="mt-12 space-y-12">
          {FAQ.map((g) => (
            <section key={g.title}>
              <h2 className="mb-4 text-sm font-bold uppercase tracking-widest text-[#8a6512]">{g.title}</h2>
              <div className="divide-y divide-gray-200 rounded-2xl border border-gray-200 bg-white">
                {g.items.map((i) => (
                  <details key={i.q} className="group px-5 py-4">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-[#1a1a1a] [&::-webkit-details-marker]:hidden">
                      {i.q}
                      <ChevronDown className="h-4 w-4 shrink-0 text-[#d4af37] transition-transform group-open:rotate-180" />
                    </summary>
                    <p className="mt-3 leading-relaxed text-[#555]">{i.a}</p>
                  </details>
                ))}
              </div>
            </section>
          ))}
        </div>
      </main>
      <Footer />
    </>
  );
}
