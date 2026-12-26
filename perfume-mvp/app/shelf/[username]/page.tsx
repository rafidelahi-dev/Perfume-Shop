import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import Shelf from "@/components/shelf/Shelf";
import ShareButton from "@/components/ui/ShareButton";
import ShelfImageButton from "@/components/shelf/ShelfImageButton";
import { L, LangToggle } from "@/lib/lang";
import { fetchPublicShelf } from "@/lib/publicShelf";

// Never cached: turning sharing off must hide the shelf straight away.
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ username: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const shelf = await fetchPublicShelf((await params).username);
  if (!shelf) return { title: "Shelf not found", robots: { index: false } };
  const title = `${shelf.name}'s perfume shelf`;
  const description = `${shelf.items.length} perfume${shelf.items.length === 1 ? "" : "s"} on ${shelf.name}'s shelf at Cloud PerfumeBD. Make your own and share it.`;
  const url = `https://www.cloudperfumebd.com/shelf/${shelf.username}`;
  return {
    title, description,
    alternates: { canonical: url },
    robots: { index: false, follow: true }, // for sharing by link; someone's bottles are not a search result
    openGraph: { title, description, type: "profile", url },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function ShelfPage({ params }: Props) {
  const shelf = await fetchPublicShelf((await params).username);
  if (!shelf) notFound();
  const { name, username, items } = shelf;
  const brands = new Set(items.map((i) => i.brand.toLowerCase())).size;
  return (
    <div className="min-h-screen bg-[#faf6ec]">
      <Header />
      <main className="mx-auto max-w-5xl px-4 pb-16 pt-24">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className="break-words font-serif text-3xl font-semibold text-[#1a1a1a] sm:text-4xl">
              <L en={`${name}'s shelf`} bn={`${name}-এর শেলফ`} />
            </h1>
            <p className="mt-1 text-sm text-gray-600">
              <L
                en={`${items.length} perfume${items.length === 1 ? "" : "s"} from ${brands} brand${brands === 1 ? "" : "s"}`}
                bn={`${brands.toLocaleString("bn-BD")}টি ব্র্যান্ডের ${items.length.toLocaleString("bn-BD")}টি পারফিউম`}
              />
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <LangToggle />
            <ShareButton title={`${name}'s perfume shelf`} path={`/shelf/${username}`} />
            {items.length > 0 && <ShelfImageButton username={username} />}
          </div>
        </div>
        {items.length > 0 ? <Shelf items={items} /> : <p className="rounded-2xl border border-black/5 bg-white p-8 text-center text-gray-600"><L en="Nothing on this shelf yet." bn="এই শেলফে এখনো কিছু নেই।" /></p>}
        <div className="mt-10 text-center">
          <p className="font-serif text-xl text-[#1a1a1a]"><L en="What's on yours?" bn="আপনার শেলফে কী আছে?" /></p>
          <Link href="/dashboard/perfumes" className="mt-3 inline-flex min-h-[44px] items-center rounded-full bg-[#1a1a1a] px-6 text-sm font-medium text-white hover:opacity-90">
            <L en="Make your own shelf" bn="নিজের শেলফ বানান" />
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
