// app/page.tsx
import { jsonLd } from "@/lib/jsonLd";
import type { Metadata } from "next";
import { createClient } from "@supabase/supabase-js";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import Link from "next/link";
import TrendingSection from "@/components/TrendingSection";
import ScrollStory from "@/components/home/ScrollStory";
import ShelfStory from "@/components/home/ShelfStory";
import { loadShelfBottles, loadStoryBottles } from "@/lib/homeStory";
import HowItWorks from "@/components/HowItWorks";
import HowToVideos from "@/components/HowToVideos";
import BrandMarquee from "@/components/BrandMarquee";
import LatestArticles from "@/components/LatestArticles";
import JustDropped from "@/components/JustDropped";
import { SITE_URL, SUPPORT_EMAIL } from "@/lib/site";

export const revalidate = 600;

async function fetchInitialTrending() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  const { data, error } = await supabase
    .from("perfume_score")
    .select(
      "id, brand, perfume_name, sub_brand, min_price, representative_images, click_score, last_clicked_at"
    )
    .order("click_score", { ascending: false })
    .order("last_clicked_at", { ascending: false })
    .limit(5);

  if (error) return [];
  return data ?? [];
}

export const metadata: Metadata = {
  title: { absolute: "Cloud PerfumeBD — Bangladesh's Fragrance Marketplace" },
  description:
    "Discover, decant & deal — Bangladesh's community-powered marketplace for genuine perfumes. Buy and sell full bottles, partials, and decants.",
  alternates: { canonical: "https://www.cloudperfumebd.com" },
};

const websiteSchema = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "Cloud PerfumeBD",
  url: "https://www.cloudperfumebd.com",
  description:
    "Bangladesh's community-powered marketplace for genuine perfumes. Discover, buy, and sell full bottles, partials, and decants.",
  potentialAction: {
    "@type": "SearchAction",
    target: {
      "@type": "EntryPoint",
      urlTemplate: "https://www.cloudperfumebd.com/perfumes?q={search_term_string}",
    },
    "query-input": "required name=search_term_string",
  },
};

const organizationSchema = (sameAs: string[]) => ({
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "Cloud PerfumeBD",
  url: SITE_URL,
  logo: `${SITE_URL}/logo.png`,
  email: SUPPORT_EMAIL,
  ...(sameAs.length > 0 && { sameAs }),
});

export default async function Home() {
  const [initialTrending, storyBottles, shelfBottles] = await Promise.all([fetchInitialTrending(), loadStoryBottles(), loadShelfBottles()]);
  const { data: socials } = await createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!)
    .from("site_socials").select("url");
  const sameAs = (socials ?? []).map((r) => r.url as string);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(websiteSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(organizationSchema(sameAs)) }}
      />
      <Header />

      <ScrollStory bottles={storyBottles} />

      <HowItWorks />
      <HowToVideos />

      {/* Freshest sell posts, so phone visitors see real stock under the banner */}
      <JustDropped />
      <ShelfStory bottles={shelfBottles} />
      <BrandMarquee />

      {/* Trending Now */}
      <TrendingSection initialPerfumes={initialTrending} />

      {/* Latest Articles */}
      <LatestArticles />

      {/* CTA Section */}
      <section className="relative py-12 sm:py-24 px-6 sm:px-12 overflow-hidden">
        <div className="absolute inset-0 bg-[#1a1a1a]">
          {/* Abstract shapes in background */}
          <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-[#d4af37]/10 rounded-full blur-[100px] translate-x-1/2 -translate-y-1/2"></div>
        </div>

        <div className="relative z-10 mx-auto max-w-4xl text-center">
          <h2 className="text-3xl md:text-5xl font-light mb-6 text-white">Ready to Find Your Scent?</h2>
          <p className="text-white/60 max-w-2xl mx-auto mb-10 font-light text-lg leading-relaxed">
            Join thousands of fragrance enthusiasts discovering, sharing, and trading exclusive perfumes from around the world.
          </p>
          <div className="flex flex-wrap justify-center gap-6">
            <Link
              href="/signup"
              className="rounded-full bg-[#d4af37] px-10 py-4 text-sm font-bold text-[#1a1a1a] hover:bg-[#c4a030] transition-all transform hover:-translate-y-1 shadow-[0_0_20px_rgba(212,175,55,0.3)]"
            >
              Start Your Journey
            </Link>
            <Link
              href="/about"
              className="rounded-full border border-white/20 bg-white/5 px-10 py-4 text-sm font-medium text-white hover:bg-white/10 transition-all backdrop-blur-sm"
            >
              Learn More
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </>
  );
}
