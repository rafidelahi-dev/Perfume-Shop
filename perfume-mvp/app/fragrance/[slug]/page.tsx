import { cache } from 'react';
import { jsonLd } from "@/lib/jsonLd";
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import Link from 'next/link';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import BlogPostCard from '@/components/blog/BlogPostCard';
import SimilarPerfumeCard from '@/components/perfume/SimilarPerfumeCard';
import DemandRequestButtons from '@/components/perfume/DemandRequestButtons';
import PerfumeGallery from '@/components/perfume/PerfumeGallery';
import { L, LangToggle } from '@/lib/lang';
import NotePyramid from '@/components/perfume/NotePyramid';
import { fetchNoteInfo } from '@/lib/queries/notes';
import { AtAGlance, BestFor } from '@/components/perfume/AtAGlance';
import { buildGlance } from '@/lib/glance';
import FeedbackSection from '@/components/reviews/FeedbackSection';
import {
  createPublicSupabase,
  fetchPerfumeBySlug,
  fetchSimilarPerfumes,
  fetchPerfumeReviewAggregate,
  fetchPerfumeReviews,
  fetchPerfumeTrend,
  type PerfumeProfile,
} from '@/lib/queries/perfumes';
import { fetchAllRows } from '@/lib/fetchAllRows';
import { banglaDescription, decantAnswer, fullName, metaDescription, publicDescription } from '@/lib/fragranceCopy';
import { listingFilter } from '@/lib/listingMatch';

export const revalidate = 600;

export async function generateStaticParams() {
  const db = createPublicSupabase();
  return fetchAllRows<{ slug: string }>((from, to) => db.from('perfumes').select('slug').order('slug').range(from, to));
}

const SITE_URL = 'https://www.cloudperfumebd.com';
const MIN_REVIEWS_FOR_SCHEMA = 3;

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const perfume = await fetchPerfumeBySlug(slug);
  if (!perfume) return { title: 'Not Found' };

  const title = `${fullName(perfume)} in Bangladesh`;
  const description = metaDescription(perfume, hasPrice(await fetchListings(perfume)));

  return {
    title,
    description,
    alternates: { canonical: `${SITE_URL}/fragrance/${perfume.slug}` },
    openGraph: { title, description, type: 'website' },
    twitter: { card: 'summary_large_image', title, description },
  };
}

type FragranceListing = {
  id: string;
  perfume_name: string | null;
  price: number | null;
  min_price: number | null;
  type: string | null;
  profiles: { display_name: string | null; username: string } | null;
};

function effectivePrice(listing: FragranceListing): number {
  if ((listing.type ?? '').toLowerCase() === 'decant' && listing.min_price != null) {
    return Number(listing.min_price);
  }
  return Number(listing.price ?? NaN);
}

const hasPrice = (listings: FragranceListing[]) => listings.some((l) => Number.isFinite(effectivePrice(l)));

type RelatedPost = {
  id: string
  slug: string
  title: string
  excerpt: string
  cover_image_url: string | null
  published_at: string | null
  blog_post_categories: { blog_categories: { name: string; slug: string } | null }[]
  blog_post_tags: { blog_tags: { name: string; slug: string } | null }[]
}

async function fetchRelatedPosts(perfume: PerfumeProfile): Promise<RelatedPost[]> {
  const supabase = createPublicSupabase();
  const terms = [perfume.name.toLowerCase(), perfume.brand.toLowerCase()];

  const { data: posts, error } = await supabase
    .from('blog_posts')
    .select(`
      id, slug, title, excerpt, cover_image_url, published_at,
      blog_post_categories(blog_categories(name, slug)),
      blog_post_tags(blog_tags(name, slug))
    `)
    .eq('status', 'published')
    .limit(20);

  if (error) throw new Error(`fetchRelatedPosts: ${error.message}`);

  return (posts as unknown as RelatedPost[]).filter((p) => {
    const catSlugs = p.blog_post_categories?.map((c) => c.blog_categories?.slug ?? '').filter(Boolean) ?? [];
    const tagSlugs = p.blog_post_tags?.map((t) => t.blog_tags?.slug ?? '').filter(Boolean) ?? [];
    const all = [...catSlugs, ...tagSlugs];
    return terms.some((term) => all.some((s) => s.includes(term) || term.includes(s)));
  }).slice(0, 2);
}

// cache(): generateMetadata and the page share one lookup per render.
const fetchListings = cache(async (perfume: PerfumeProfile): Promise<FragranceListing[]> => {
  const supabase = createPublicSupabase();
  const { data, error } = await supabase
    .from('listings')
    .select('id, perfume_name, price, min_price, type, profiles!inner(display_name, username)')
    .or(listingFilter(perfume))
    .eq('is_hidden', false)
    .neq('status', 'sold')
    .order('price', { ascending: true })
    .limit(20);

  if (error) throw new Error(`fetchListings: ${error.message}`);
  return ((data ?? []) as unknown as FragranceListing[]).sort(
    (a, b) => effectivePrice(a) - effectivePrice(b)
  );
});

const FRESH_ACCORDS = ['citrus', 'aquatic', 'fresh', 'green', 'marine', 'aromatic'];
const HEAVY_ACCORDS = ['oud', 'amber', 'vanilla', 'gourmand', 'sweet', 'smoky', 'tobacco', 'leather', 'balsamic', 'warm spicy'];

/** One honest, accord-driven line on how the scent behaves in Bangladesh's heat and humidity. */
function climateNote(accords: string[]): { en: string; bn: string } | null {
  const a = accords.map((x) => x.toLowerCase());
  const fresh = a.some((x) => FRESH_ACCORDS.includes(x));
  const heavy = a.some((x) => HEAVY_ACCORDS.includes(x));
  if (heavy && !fresh) return {
    en: "Its rich, warm profile is best for the cooler months (November to February), evenings and air-conditioned rooms. In Dhaka's summer humidity, go easy on the sprays.",
    bn: 'ঘ্রাণটা ভারী ও উষ্ণ, তাই শীতকাল (নভেম্বর থেকে ফেব্রুয়ারি), সন্ধ্যা আর এসি রুমে সবচেয়ে ভালো মানায়। ঢাকার গরমে কম স্প্রে করুন।',
  };
  if (fresh && !heavy) return {
    en: "Its fresh, bright profile suits Bangladesh's hot and humid months, though fresh scents tend to fade faster in the heat, so reapply during the day.",
    bn: 'ঘ্রাণটা সতেজ, তাই বাংলাদেশের গরম আর আর্দ্র মাসগুলোতে মানায়। তবে গরমে সতেজ ঘ্রাণ তাড়াতাড়ি মিলিয়ে যায়, তাই দিনে আরেকবার স্প্রে করুন।',
  };
  if (heavy && fresh) return {
    en: 'It mixes fresh and warm sides, so it can work in both seasons: lighter sprays in summer, more in winter.',
    bn: 'এতে সতেজ আর উষ্ণ দুই দিকই আছে, তাই দুই মৌসুমেই চলে: গরমে কম স্প্রে, শীতে একটু বেশি।',
  };
  return null;
}

export default async function FragrancePage({ params }: Props) {
  const { slug } = await params;
  const perfume = await fetchPerfumeBySlug(slug);
  if (!perfume) notFound();

  const [listings, relatedPosts, similarPerfumes, aggregate, reviews, trend, noteInfo] = await Promise.all([
    fetchListings(perfume),
    fetchRelatedPosts(perfume),
    fetchSimilarPerfumes(perfume),
    fetchPerfumeReviewAggregate(perfume.id),
    fetchPerfumeReviews(perfume.id),
    fetchPerfumeTrend(perfume.id),
    fetchNoteInfo([...perfume.top_notes, ...perfume.heart_notes, ...perfume.base_notes]),
  ]);

  const prices = listings.map(effectivePrice).filter(Number.isFinite);
  const lowPrice = prices.length > 0 ? Math.min(...prices) : null;
  const highPrice = prices.length > 0 ? Math.max(...prices) : null;
  const glance = buildGlance(aggregate, lowPrice, trend);
  const description = publicDescription(perfume.house_description);
  const descriptionBn = banglaDescription(perfume, noteInfo) || description;
  const climate = climateNote(perfume.accords);

  const productSchema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: perfume.name,
    brand: { '@type': 'Brand', name: perfume.brand },
    description: metaDescription(perfume, lowPrice !== null),
    ...(perfume.images && perfume.images.length > 0 && { image: perfume.images }),
    ...(listings.length > 0 && {
      offers: {
        '@type': 'AggregateOffer',
        priceCurrency: 'BDT',
        offerCount: listings.length,
        availability: 'https://schema.org/InStock',
        ...(lowPrice !== null && { lowPrice: lowPrice.toFixed(2) }),
        ...(highPrice !== null && { highPrice: highPrice.toFixed(2) }),
      },
    }),
    ...(aggregate.review_count >= MIN_REVIEWS_FOR_SCHEMA && aggregate.rating_avg != null && {
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: aggregate.rating_avg.toFixed(1),
        ratingCount: aggregate.review_count,
        bestRating: 5,
        worstRating: 1,
      },
    }),
  };

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: 'Fragrances', item: `${SITE_URL}/fragrances` },
      { '@type': 'ListItem', position: 3, name: perfume.name, item: `${SITE_URL}/fragrance/${perfume.slug}` },
    ],
  };

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: [
      {
        '@type': 'Question',
        name: `Is ${perfume.name} available in Bangladesh?`,
        acceptedAnswer: {
          '@type': 'Answer',
          text:
            listings.length > 0
              ? `Yes, ${perfume.name} by ${perfume.brand} is currently available in ${listings.length} listing${listings.length > 1 ? 's' : ''} on Cloud PerfumeBD.`
              : `No live listing on Cloud PerfumeBD is matched to ${perfume.name} by ${perfume.brand} right now, but you can check back as sellers list new stock.`,
        },
      },
      {
        '@type': 'Question',
        name: `Can I buy a decant of ${perfume.name}?`,
        acceptedAnswer: {
          '@type': 'Answer',
          text: decantAnswer(perfume.name, listings.map((l) => l.type)),
        },
      },
      ...(lowPrice !== null
        ? [
            {
              '@type': 'Question',
              name: `What is the price of ${perfume.name} in Bangladesh?`,
              acceptedAnswer: {
                '@type': 'Answer',
                text:
                  highPrice !== null && highPrice !== lowPrice
                    ? `${perfume.name} decant and bottle prices on Cloud PerfumeBD currently range from TK${lowPrice.toFixed(0)} to TK${highPrice.toFixed(0)}, depending on size and seller.`
                    : `${perfume.name} is currently listed from TK${lowPrice.toFixed(0)} on Cloud PerfumeBD.`,
              },
            },
          ]
        : []),
    ],
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Google rejects a Product with no price/rating, so only emit it once there is a real offer or rating. */}
      {('offers' in productSchema || 'aggregateRating' in productSchema) && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd(productSchema) }}
        />
      )}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(faqSchema) }}
      />
      <Header />
      <main className="mx-auto max-w-4xl px-4 pb-16 pt-24">
        <div className="mb-8">
          <p className="text-xs uppercase tracking-widest text-[#d4af37] font-semibold mb-1">
            {perfume.brand}
          </p>
          <h1 className="text-3xl font-serif font-bold text-[#1a1a1a] mb-2">
            {perfume.name} Decants in Bangladesh
          </h1>
          <p className="text-gray-500 text-sm">
            <L
              en={`Notes, reviews and seller listings for ${perfume.name} in Bangladesh.`}
              bn={`বাংলাদেশে ${perfume.name}: নোট, রিভিউ আর সেলারদের লিস্টিং।`}
            />
          </p>
          {description && (
            <p className="text-gray-600 text-sm mt-3 max-w-2xl"><L en={description} bn={descriptionBn} /></p>
          )}
          <LangToggle className="mt-4" />
        </div>

        <div className="mb-8 grid items-start gap-6 md:grid-cols-2">
          <PerfumeGallery images={perfume.images ?? []} name={perfume.name} />
          <AtAGlance glance={glance} accords={perfume.accords} />
        </div>

        <BestFor glance={glance} />

        <section className="mb-12 rounded-2xl border border-black/5 bg-white p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-lg font-serif font-semibold text-[#1a1a1a]"><L en="Note Pyramid" bn="নোট পিরামিড" /></h2>
          </div>
          <NotePyramid
            top={perfume.top_notes}
            heart={perfume.heart_notes}
            base={perfume.base_notes}
            info={noteInfo}
          />
        </section>

        <section className="mb-12 rounded-2xl border border-black/5 bg-white p-6">
          <h2 className="mb-3 text-lg font-serif font-semibold text-[#1a1a1a]">
            <L en={`${perfume.name} in Bangladesh`} bn={`বাংলাদেশে ${perfume.name}`} />
          </h2>
          <div className="space-y-2 text-sm text-gray-600">
            <p>
              {listings.length > 0 ? (
                <L
                  en={`${perfume.name} has ${listings.length} listing${listings.length > 1 ? 's' : ''} here right now, with prices in BDT (৳).`}
                  bn={`এখন এখানে ${perfume.name}-এর ${listings.length.toLocaleString('bn-BD')}টি লিস্টিং আছে, দাম টাকায় (৳)।`}
                />
              ) : (
                <L
                  en="No live listing is matched to this page right now. Use the request button below to tell sellers you want it, and we will show prices in BDT (৳) as soon as one lists it."
                  bn="এই পারফিউমের কোনো লিস্টিং এখন নেই। নিচের বাটনে অনুরোধ জানান, সেলাররা জানবেন আপনি এটি চান। কেউ লিস্ট করলেই এখানে দাম (৳) দেখা যাবে।"
                />
              )}
            </p>
            {climate && <p><L {...climate} /></p>}
            <p>
              <L
                en="Buy from a seller with a profile and reviews, and ask for the batch code to check authenticity before you pay."
                bn="প্রোফাইল আর রিভিউ আছে এমন সেলারের কাছ থেকে কিনুন, আর টাকা দেওয়ার আগে ব্যাচ কোড চেয়ে আসল কি না মিলিয়ে নিন।"
              />
            </p>
          </div>
        </section>

        <div className="mb-12 rounded-2xl border border-black/5 bg-white p-6">
          <FeedbackSection
            perfumeId={perfume.id}
            slug={perfume.slug}
            perfumeName={perfume.name}
            initialAggregate={aggregate}
            initialReviews={reviews}
          />
        </div>

        {listings.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-200 bg-white py-16 text-center">
            <p className="text-gray-500 font-light">
              <L en="No listings yet. Check back soon as more sellers join." bn="এখনো কোনো লিস্টিং নেই। আরও সেলার যোগ দিচ্ছেন, শিগগির আবার দেখুন।" />
            </p>
            <DemandRequestButtons perfumeId={perfume.id} />
          </div>
        ) : (
          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {listings.map((listing) => {
              const price = effectivePrice(listing);
              const seller = listing.profiles;
              if (!seller?.username) return null;
              return (
                <li key={listing.id}>
                  <Link
                    href={`/perfumes/${seller.username}/${listing.id}`}
                    className="block rounded-2xl border border-black/5 bg-white p-4 shadow-sm hover:shadow-md hover:border-[#d4af37]/30 transition-all"
                  >
                    <p className="text-xs text-gray-400 mb-1 uppercase tracking-wide">
                      {listing.type ?? 'listing'}
                    </p>
                    <p className="font-serif font-semibold text-[#1a1a1a] mb-2">
                      {listing.perfume_name}
                    </p>
                    <p className="text-xl font-bold text-[#d4af37]">
                      {Number.isFinite(price) ? `TK${price.toFixed(0)}` : 'Price on Contact'}
                    </p>
                    <p className="text-xs text-gray-500 mt-2">
                      by {seller.display_name ?? seller.username}
                    </p>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}

        {(perfume.authenticity_batch_code || perfume.authenticity_packaging_notes || perfume.authenticity_other_notes) && (
          <section className="mt-12 rounded-2xl border border-black/5 bg-white p-6">
            <h2 className="text-lg font-serif font-semibold text-[#1a1a1a] mb-4">
              How to Spot a Fake {perfume.name}
            </h2>
            <div className="space-y-3 text-sm text-gray-600">
              {perfume.authenticity_batch_code && (
                <div>
                  <p className="text-xs uppercase tracking-widest text-gray-400 mb-1">Batch Code</p>
                  <p>{perfume.authenticity_batch_code}</p>
                </div>
              )}
              {perfume.authenticity_packaging_notes && (
                <div>
                  <p className="text-xs uppercase tracking-widest text-gray-400 mb-1">Cap &amp; Box Print</p>
                  <p>{perfume.authenticity_packaging_notes}</p>
                </div>
              )}
              {perfume.authenticity_other_notes && (
                <div>
                  <p className="text-xs uppercase tracking-widest text-gray-400 mb-1">Other Signs</p>
                  <p>{perfume.authenticity_other_notes}</p>
                </div>
              )}
            </div>
          </section>
        )}

        {similarPerfumes.length > 0 && (
          <div className="mt-16">
            <h2 className="text-xl font-serif font-semibold text-[#1a1a1a] mb-6"><L en="Similar Perfumes" bn="কাছাকাছি পারফিউম" /></h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {similarPerfumes.map((p) => (
                <SimilarPerfumeCard key={p.id} slug={p.slug} name={p.name} brand={p.brand} accords={p.accords} />
              ))}
            </div>
          </div>
        )}

        {relatedPosts.length > 0 && (
          <div className="mt-16">
            <h2 className="text-xl font-serif font-semibold text-[#1a1a1a] mb-6"><L en="Related Reading" bn="আরও পড়ুন" /></h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {relatedPosts.map((post) => {
                const cat = post.blog_post_categories?.[0]?.blog_categories?.name ?? null;
                return (
                  <BlogPostCard
                    key={post.id}
                    slug={post.slug}
                    title={post.title}
                    excerpt={post.excerpt}
                    cover_image_url={post.cover_image_url}
                    published_at={post.published_at}
                    category={cat}
                  />
                );
              })}
            </div>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
