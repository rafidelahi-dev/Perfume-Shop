import { jsonLd } from "@/lib/jsonLd";
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronDown } from 'lucide-react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import BlogPostCard from '@/components/blog/BlogPostCard';
import SimilarPerfumeCard from '@/components/perfume/SimilarPerfumeCard';
import { OtherShops, OurListings, PriceDrop, sizeOf, type FragranceListing } from '@/components/perfume/WhereToBuy';
import { fetchShopOffers } from '@/lib/queries/shopOffers';
import { fetchPerfumeListings } from '@/lib/queries/perfumeListings';
import AddToShelf from '@/components/shelf/AddToShelf';
import PerfumeGallery from '@/components/perfume/PerfumeGallery';
import { L, LangToggle } from '@/lib/lang';
import NotePyramid from '@/components/perfume/NotePyramid';
import { fetchNoteInfo } from '@/lib/queries/notes';
import { AtAGlance, BestFor, glanceHasData } from '@/components/perfume/AtAGlance';
import WillILikeIt from '@/components/perfume/WillILikeIt';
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
import { banglaDescription, fragranceFaq, fullName, metaDescription, priceAnswer, priceFacts, publicDescription } from '@/lib/fragranceCopy';
import { effectivePrice } from '@/lib/listingUtils';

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

  const [listings, offers] = await Promise.all([fetchPerfumeListings(perfume), fetchShopOffers(perfume.id)]);
  const facts = priceFacts(ownPrices(listings), offers);
  // "Price" only when the page really shows one.
  const title = `${fullName(perfume)} ${facts ? 'Price ' : ''}in Bangladesh`;
  const description = metaDescription(perfume, facts);
  const url = `${SITE_URL}/fragrance/${perfume.slug}`;

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, siteName: 'Cloud PerfumeBD', type: 'website' },
    twitter: { card: 'summary_large_image', title, description },
  };
}

const ownPrices = (listings: FragranceListing[]) =>
  listings.map((l) => {
    const price = effectivePrice(l);
    return { price, size: sizeOf(l, price), type: l.type };
  });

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

  const [listings, relatedPosts, similarPerfumes, aggregate, reviews, trend, noteInfo, offers] = await Promise.all([
    fetchPerfumeListings(perfume),
    fetchRelatedPosts(perfume),
    fetchSimilarPerfumes(perfume),
    fetchPerfumeReviewAggregate(perfume.id),
    fetchPerfumeReviews(perfume.id),
    fetchPerfumeTrend(perfume.id),
    fetchNoteInfo([...perfume.top_notes, ...perfume.heart_notes, ...perfume.base_notes]),
    fetchShopOffers(perfume.id),
  ]);

  const prices = listings.map(effectivePrice).filter(Number.isFinite);
  const lowPrice = prices.length > 0 ? Math.min(...prices) : null;
  const glance = buildGlance(aggregate, lowPrice, trend);
  const description = publicDescription(perfume.house_description);
  const descriptionBn = banglaDescription(perfume, noteInfo) || description;
  const name = fullName(perfume);
  const own = ownPrices(listings);
  const facts = priceFacts(own, offers);
  const faq = fragranceFaq(perfume, own, offers, descriptionBn, climateNote(perfume.accords));

  const productSchema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name,
    brand: { '@type': 'Brand', name: perfume.brand },
    description: metaDescription(perfume, facts),
    ...(perfume.images && perfume.images.length > 0 && { image: perfume.images }),
    // Google's "shopping aggregator" form: our listings plus the shop prices shown on this page.
    ...(facts && {
      offers: {
        '@type': 'AggregateOffer',
        priceCurrency: 'BDT',
        offerCount: facts.count,
        availability: 'https://schema.org/InStock',
        lowPrice: facts.low.price.toFixed(2),
        highPrice: facts.high.toFixed(2),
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
      { '@type': 'ListItem', position: 3, name, item: `${SITE_URL}/fragrance/${perfume.slug}` },
    ],
  };

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq.map(({ q, a }) => ({ '@type': 'Question', name: q.en, acceptedAnswer: { '@type': 'Answer', text: a.en } })),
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
          <h1 className="text-3xl font-serif font-bold text-[#1a1a1a] mb-2">
            <span className="mb-1 block font-sans text-xs font-semibold uppercase leading-4 tracking-widest text-[#d4af37]">{perfume.brand} </span>
            {perfume.name}
          </h1>
          <p className="text-gray-600 text-sm">
            <L
              {...(facts
                ? priceAnswer(name, facts)
                : { en: `Notes, reviews and seller listings for ${name} in Bangladesh.`, bn: `বাংলাদেশে ${name}: নোট, রিভিউ আর সেলারদের লিস্টিং।` })}
            />
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <LangToggle />
            <AddToShelf slug={perfume.slug} brand={perfume.brand} name={perfume.name} />
          </div>
        </div>

        <div className={`mb-8 grid items-start gap-6 ${glanceHasData(glance) ? "md:grid-cols-2" : ""}`}>
          <PerfumeGallery images={perfume.images ?? []} name={perfume.name} />
          <AtAGlance glance={glance} accords={perfume.accords} />
        </div>

        <BestFor glance={glance} />

        <section className="mb-8 rounded-2xl border border-black/5 bg-white p-6">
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

        {description && (
          <section className="mb-8 rounded-2xl border border-black/5 bg-white p-6">
            <h2 className="mb-3 text-lg font-serif font-semibold text-[#1a1a1a]">
              <L en={`About ${perfume.name}`} bn={`${perfume.name} সম্পর্কে`} />
            </h2>
            <p className="text-sm leading-relaxed text-gray-600"><L en={description} bn={descriptionBn} /></p>
          </section>
        )}

        <OurListings listings={listings} perfumeId={perfume.id} name={perfume.name} />

        <OtherShops offers={offers} name={perfume.name} image={perfume.images?.[0] ?? null} />
        {facts && <PriceDrop perfumeId={perfume.id} />}
        <div className="mb-8 flex flex-wrap gap-3">
          <Link href={`/fragrances?like=${perfume.slug}&cheaper=1`} className="inline-flex min-h-[44px] items-center rounded-full border border-black/15 bg-white px-5 text-sm font-medium hover:border-[#d4af37]">
            <L en="Find cheaper perfumes like this" bn="এমন ঘ্রাণের কম দামি পারফিউম" />
          </Link>
          <Link href={`/compare?p=${perfume.slug}`} className="inline-flex min-h-[44px] items-center rounded-full border border-black/15 bg-white px-5 text-sm font-medium hover:border-[#d4af37]">
            <L en="Compare with another" bn="অন্যটির সাথে তুলনা" />
          </Link>
        </div>

        <section className="mb-8 rounded-2xl border border-black/5 bg-white p-6">
          <h2 className="mb-2 text-lg font-serif font-semibold text-[#1a1a1a]">
            <L en={`Questions about ${perfume.name}`} bn={`${perfume.name} নিয়ে প্রশ্ন`} />
          </h2>
          <div className="divide-y divide-gray-200">
            {faq.map(({ q, a }, i) => (
              <details key={q.en} open={i === 0} className="group py-3">
                <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium text-[#1a1a1a] [&::-webkit-details-marker]:hidden">
                  <h3><L {...q} /></h3>
                  <ChevronDown className="h-4 w-4 shrink-0 text-[#d4af37] transition-transform group-open:rotate-180" aria-hidden="true" />
                </summary>
                <p className="pb-1 text-sm leading-relaxed text-gray-600"><L {...a} /></p>
              </details>
            ))}
          </div>
        </section>

        <WillILikeIt slug={perfume.slug} name={perfume.name} />

        <div className="mb-8 rounded-2xl border border-black/5 bg-white p-6">
          <FeedbackSection
            perfumeId={perfume.id}
            slug={perfume.slug}
            perfumeName={perfume.name}
            initialAggregate={aggregate}
            initialReviews={reviews}
          />
        </div>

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
