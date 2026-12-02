import Link from "next/link";
import { createClient } from "@supabase/supabase-js";
import Marquee from "./motion/Marquee";

export default async function BrandMarquee() {
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  const { data } = await supabase.rpc("get_trending_brands").limit(16);
  const brands = (data as { brand: string }[] | null) ?? [];
  if (brands.length < 4) return null;

  return (
    <section className="bg-[#fdfbf7] pb-12 sm:pb-16" aria-label="Browse by brand">
      <p className="mb-4 text-center text-xs font-semibold uppercase tracking-[0.25em] text-[#999]">Browse by brand</p>
      <Marquee>
        {brands.map((b) => (
          <Link
            key={b.brand}
            href={`/perfumes?brand=${encodeURIComponent(b.brand)}`}
            className="whitespace-nowrap rounded-full border border-[#1a1a1a]/10 bg-white px-6 py-2.5 font-serif text-[#1a1a1a] transition hover:border-[#d4af37] hover:text-[#d4af37]"
          >
            {b.brand}
          </Link>
        ))}
      </Marquee>
    </section>
  );
}
