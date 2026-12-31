// server component
import { jsonLd } from "@/lib/jsonLd";
import SellerRatingBadge from "@/components/reviews/SellerRatingBadge";
import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { cache } from "react";
import { createPublicSupabase } from "@/lib/queries/perfumes";
import { fetchAllRows } from "@/lib/fetchAllRows";
import TimeAgo from "@/components/TimeAgo";
import type { Metadata } from "next";
import { Phone, MessageCircle, Facebook, Zap, BadgeCheck, CalendarDays, Package } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import DecantOptions from "../../components/DecantOptions";
import ImageGallery from "./ImageGallery";
import ListingActions from "./ListingActions";
import TrackedLink from "@/components/TrackedLink";
import TrackView from "@/components/TrackView";
import { SITE_URL } from "@/lib/site";
import { listingUrl, pricePerMl,timeAgo, typeLabel, waUrl } from "@/lib/listingUtils";

export const revalidate = 300;

export async function generateStaticParams() {
  const db = createPublicSupabase();
  const rows = await fetchAllRows((from, to) =>
    db.from("listings").select("id, profiles!inner(username)").eq("is_hidden", false).not("profiles.username", "is", null).order("id").range(from, to)
  );
  return rows.map((l) => ({ id: l.id as string, username: (l.profiles as unknown as { username: string }).username }));
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

// cache(): metadata and page share one lookup. Database errors throw so they are never cached as "not found".
const fetchListing = cache(async (username: string, id: string) => {
  const supabase = createPublicSupabase();
  const { data: profile, error: pErr } = await supabase
    .from("profiles")
    .select("id, username, display_name, avatar_url, contact_number, whatsapp_number, messenger_link, facebook_link, bio, phone_verified, created_at")
    .eq("username", username)
    .maybeSingle();
  if (pErr) throw new Error(`listing seller: ${pErr.message}`);
  if (!profile) return null;
  if (!UUID.test(id)) return { profile, listing: null };

  const { data: listing, error: lErr } = await supabase
    .from("listings")
    .select(`
      id, brand, perfume_name, sub_brand,
      type, price, min_price, decant_options,
      bottle_size_ml, partial_left_ml,
      images, created_at, status
    `)
    .eq("id", id)
    .eq("user_id", profile.id)
    .eq("is_hidden", false)
    .maybeSingle();
  if (lErr) throw new Error(`listing: ${lErr.message}`);
  return { profile, listing };
});

type Props = { params: Promise<{ username: string; id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username, id } = await params;
  const found = await fetchListing(username, id);
  if (!found?.listing) {
    return { title: "Listing Not Found | CloudPerfumeBD" };
  }
  const { profile, listing } = found;

  const isDecant = (listing.type ?? "").toLowerCase() === "decant";
  const priceNum = isDecant && listing.min_price != null
    ? Number(listing.min_price)
    : Number(listing.price ?? NaN);
  const priceText = Number.isFinite(priceNum) ? `TK${priceNum.toFixed(0)}` : "price on contact";
  const displayName = profile.display_name ?? profile.username;

  type DecantOption = { ml: number; price: number };
  const decantOptions = Array.isArray(listing.decant_options)
    ? (listing.decant_options as DecantOption[]).sort((a, b) => a.ml - b.ml)
    : [];
  const sizeStr = isDecant && decantOptions.length > 0
    ? decantOptions.map((o) => `${o.ml}ml`).join("/")
    : null;
  const typeLabel = isDecant
    ? `Decant${sizeStr ? ` ${sizeStr}` : ""}`
    : (listing.type ?? "").charAt(0).toUpperCase() + (listing.type ?? "").slice(1);

  // "price" + "decant" are the words people actually search; keep them in the title.
  const titlePrice = Number.isFinite(priceNum) ? ` (৳${priceNum.toFixed(0)})` : "";
  const title = `${listing.brand} ${listing.perfume_name} Price in Bangladesh${titlePrice} — ${typeLabel}`;
  const description = `${listing.brand} ${listing.perfume_name} ${typeLabel.toLowerCase()} price in Bangladesh: ${Number.isFinite(priceNum) ? `from ${priceText}` : priceText}, sold by ${displayName}. Contact the seller directly.`.slice(0, 158);
  // Chat apps skip heavy previews (phone photos run to 700KB+), so share a resized copy.
  const photo = Array.isArray(listing.images) ? (listing.images as string[])[0] : undefined;
  const image = photo ? `${SITE_URL}/_next/image?url=${encodeURIComponent(photo)}&w=828&q=75` : undefined;

  return {
    title,
    description,
    alternates: { canonical: `https://www.cloudperfumebd.com/perfumes/${username}/${id}` },
    openGraph: {
      title,
      description,
      ...(image ? { images: [{ url: image, alt: listing.perfume_name }] } : {}),
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      ...(image ? { images: [image] } : {}),
    },
  };
}

export default async function ListingDetailPage({ params }: Props) {
  const { username, id } = await params;
  const supabase = createPublicSupabase();

  const found = await fetchListing(username, id);
  if (!found) redirect("/perfumes");
  const { profile, listing } = found;
  if (!listing) notFound();

  const [posts, catalog, rating] = await Promise.all([
    supabase
      .from("listings")
      .select("id", { count: "exact", head: true })
      .eq("user_id", profile.id)
      .eq("is_hidden", false)
      .neq("status", "paused"),
    // Community reviews come from the perfume catalog entry matching this listing.
    supabase
      .from("perfumes")
      .select("id, slug, name, top_notes, heart_notes, base_notes")
      .ilike("brand", listing.brand ?? "")
      .ilike("name", listing.perfume_name ?? "")
      .limit(1)
      .maybeSingle(),
    supabase.rpc("get_seller_rating", { p_seller_id: profile.id }).single(),
  ]);
  const err = posts.error ?? catalog.error ?? rating.error;
  if (err) throw new Error(`listing page: ${err.message}`);
  const sellerPostCount = posts.count;
  const catalogPerfume = catalog.data;
  const sellerRatingRow = rating.data as { rating_count: number | string; rating_avg: number | string | null } | null;
  const sellerRatingCount = Number(sellerRatingRow?.rating_count ?? 0);
  const sellerRatingAvg = sellerRatingRow?.rating_avg != null ? Number(sellerRatingRow.rating_avg) : null;

  let avgRating: number | null = null;
  let reviewCount = 0;
  let perfumeReviews: { rating: number; review_text: string | null; created_at: string }[] = [];
  if (catalogPerfume?.id) {
    const [{ data: agg, error: aErr }, { data: list, error: vErr }] = await Promise.all([
      supabase.rpc("get_perfume_review_aggregate", { p_perfume_id: catalogPerfume.id }).single(),
      supabase.rpc("get_perfume_reviews", { p_perfume_id: catalogPerfume.id, p_limit: 20 }),
    ]);
    const reviewErr = aErr ?? vErr;
    if (reviewErr) throw new Error(`listing reviews: ${reviewErr.message}`);
    const row = agg as { review_count: number | string; rating_avg: number | string | null } | null;
    reviewCount = Number(row?.review_count ?? 0);
    // Same threshold as the fragrance page: too few ratings is noise.
    if (reviewCount >= 3 && row?.rating_avg != null) avgRating = Number(row.rating_avg);
    perfumeReviews = (list ?? []) as typeof perfumeReviews;
  }

  // --- Calculated Properties ---

  const hasAnyContact =
    !!profile.whatsapp_number ||
    !!profile.messenger_link ||
    !!profile.facebook_link ||
    !!profile.contact_number;

  const isSold = listing.status === "sold";
  const isPaused = listing.status === "paused";
  const ppm = pricePerMl(listing);
  const posted = timeAgo(listing.created_at);
  const memberSince = profile.created_at
    ? new Date(profile.created_at).toLocaleDateString("en-US", { month: "short", year: "numeric" })
    : null;
  const pageUrl = listingUrl(username, id);
  const shareText = `${listing.brand ?? ""} ${listing.perfume_name ?? ""} (${typeLabel(listing.type)}) on Cloud PerfumeBD`.trim();

  const isDecant = (listing.type ?? "").toLowerCase() === "decant";
  const priceToShow =
    isDecant && listing.min_price != null ? Number(listing.min_price) : Number(listing.price ?? NaN);

  // --- Component Rendering ---

  const productSchema = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: listing.perfume_name,
    brand: { "@type": "Brand", name: listing.brand },
    ...(listing.sub_brand ? { description: listing.sub_brand } : {}),
    image: Array.isArray(listing.images) && listing.images.length > 0
      ? (listing.images as string[])
      : undefined,
    offers: {
      "@type": "Offer",
      priceCurrency: "BDT",
      price: Number.isFinite(priceToShow) ? priceToShow.toFixed(2) : undefined,
      availability: isSold ? "https://schema.org/SoldOut" : isPaused ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
      url: `https://www.cloudperfumebd.com/perfumes/${username}/${id}`,
      seller: {
        "@type": "Person",
        name: profile.display_name ?? profile.username,
        url: `https://www.cloudperfumebd.com/perfumes/${username}`,
      },
    },
    ...(avgRating !== null
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: avgRating.toFixed(1),
            reviewCount,
            bestRating: 5,
            worstRating: 1,
          },
          review: perfumeReviews
            .filter((r) => r.review_text)
            .slice(0, 3)
            .map((r) => ({
              "@type": "Review",
              reviewRating: {
                "@type": "Rating",
                ratingValue: r.rating,
                bestRating: 5,
                worstRating: 1,
              },
              reviewBody: r.review_text,
              datePublished: r.created_at?.split("T")[0],
            })),
        }
      : {}),
  };

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Perfumes", item: "https://www.cloudperfumebd.com/perfumes" },
      { "@type": "ListItem", position: 2, name: profile.display_name ?? profile.username, item: `https://www.cloudperfumebd.com/perfumes/${username}` },
      { "@type": "ListItem", position: 3, name: `${listing.brand} — ${listing.perfume_name}`, item: `https://www.cloudperfumebd.com/perfumes/${username}/${id}` },
    ],
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(productSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbSchema) }} />
      <TrackView event={["view_item", { currency: "BDT", value: Number.isFinite(priceToShow) ? priceToShow : undefined, items: [{ item_id: listing.id, item_name: listing.perfume_name, item_brand: listing.brand, item_category: listing.type }] },
        { name: "ViewContent", params: { content_ids: [listing.id], content_type: "product", content_name: `${listing.brand} ${listing.perfume_name}`, content_category: listing.type, value: Number.isFinite(priceToShow) ? priceToShow : undefined, currency: "BDT" } }]} />
      <Header />
      <main className="mx-auto max-w-6xl px-4 pb-12 pt-20 sm:pt-24">
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-10">
          
          {/* 1. Images Section (Left Column) */}
          <div className="lg:sticky lg:top-24">
            {(listing.images ?? []).length > 0 ? (
              <ImageGallery
                images={listing.images as string[]}
                perfumeName={listing.perfume_name ?? "Perfume"}
              />
            ) : (
              <div className="h-[400px] w-full rounded-xl bg-gray-200 flex items-center justify-center text-gray-500 shadow-lg border border-gray-300">
                <Zap className="w-8 h-8 mr-2" /> No Images Available
              </div>
            )}
          </div>

          {/* 2. Content & Seller Section (Right Column) */}
          <div className="space-y-5">

            {isPaused && (
              <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 font-semibold text-amber-900">
                The seller is not selling this right now.
              </p>
            )}

            {isSold && (
              <div role="status" className="rounded-xl border border-gray-300 bg-gray-900 px-5 py-4 text-white">
                <p className="font-semibold">This one is sold.</p>
                <p className="mt-0.5 text-sm text-white/70">
                  <Link href={`/perfumes/${profile.username}`} className="underline hover:text-[#d4af37]">
                    See what else this seller has
                  </Link>{" "}
                  or{" "}
                  <Link href="/perfumes" className="underline hover:text-[#d4af37]">
                    browse all sell posts
                  </Link>
                  .
                </p>
              </div>
            )}

            {/* Title block: perfume name leads, brand is the small label above it */}
            <div>
              <div className="flex items-start justify-between gap-4">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8a6512]">
                  {listing.brand}{listing.sub_brand ? ` · ${listing.sub_brand}` : ""}
                </p>
                <ListingActions variant="share" listingId={listing.id} sellerId={profile.id} url={pageUrl} shareText={shareText} returnTo={`/perfumes/${username}/${id}`} />
              </div>
              <h1 className="mt-1.5 font-serif text-3xl font-semibold leading-tight text-[#1a1a1a] sm:text-4xl">{listing.perfume_name}</h1>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-gray-600">
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${isDecant ? "bg-indigo-100 text-indigo-800" : "bg-teal-100 text-teal-800"}`}>{typeLabel(listing.type)}</span>
                {listing.type === "partial" && listing.partial_left_ml ? <span>{listing.partial_left_ml} ml left</span> : null}
                {listing.type === "intact" && listing.bottle_size_ml ? <span>{listing.bottle_size_ml} ml</span> : null}
                {posted ? <span className="text-gray-400">· Posted <TimeAgo date={listing.created_at} initial={posted} /></span> : null}
              </div>
            </div>

            {/* Price + sizes */}
            <div className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="text-4xl font-bold tracking-tight text-[#1a1a1a]">
                  {Number.isFinite(priceToShow) ? `৳${priceToShow.toLocaleString("en-US", { maximumFractionDigits: 2 })}` : "Price on contact"}
                </span>
                {isDecant && listing.min_price != null && (
                  <span className="text-sm text-gray-500">{listing.min_price === listing.price ? "fixed decant price" : "starting price"}</span>
                )}
                {ppm != null && (
                  <span className="text-sm font-medium text-[#8a6512]">{isDecant ? "from" : "about"} ৳{ppm.toFixed(0)} / ml</span>
                )}
              </div>
              {isDecant && Array.isArray(listing.decant_options) && listing.decant_options.length > 0 && (
                <div className="mt-4 border-t border-black/5 pt-4">
                  <h3 className="mb-2 text-sm font-semibold text-gray-700">Sizes</h3>
                  <DecantOptions options={listing.decant_options} maxInline={4} />
                </div>
              )}
            </div>

            {/* Seller + contact: the one place to act */}
            <div className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
              <div className="flex items-start gap-4">
                {profile.avatar_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={profile.avatar_url} alt={profile.display_name ?? profile.username}
                    className="h-14 w-14 rounded-full object-cover ring-2 ring-[#d4af37]/50" />
                ) : (
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-gray-200 text-lg font-bold text-gray-500">
                    {(profile.display_name ?? profile.username).charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-lg font-semibold text-gray-900">
                    <Link href={`/perfumes/${profile.username}`} className="truncate hover:text-[#8a6512]">{profile.display_name ?? profile.username}</Link>
                    {profile.phone_verified && <BadgeCheck className="h-5 w-5 shrink-0 text-[#8a6d00]" aria-label="Phone verified" />}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500">
                    <SellerRatingBadge avg={sellerRatingAvg} count={sellerRatingCount} />
                    {typeof sellerPostCount === "number" && (
                      <span className="inline-flex items-center gap-1"><Package className="h-3.5 w-3.5" aria-hidden="true" /> {sellerPostCount} sell post{sellerPostCount === 1 ? "" : "s"}</span>
                    )}
                    {memberSince && (
                      <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" aria-hidden="true" /> Since {memberSince}</span>
                    )}
                  </div>
                  {profile.bio && <p className="mt-1 line-clamp-2 text-sm italic text-gray-500">{profile.bio}</p>}
                </div>
                <ListingActions variant="follow" listingId={listing.id} sellerId={profile.id} url={pageUrl} shareText={shareText} returnTo={`/perfumes/${username}/${id}`} />
              </div>

              {hasAnyContact && (
                <div className="mt-5 border-t border-black/5 pt-4">
                  <p className="mb-2 text-sm font-semibold text-gray-700">Contact {(profile.display_name ?? profile.username).split(" ")[0]}</p>
                  <div className="flex flex-wrap gap-2">
                    {profile.whatsapp_number && (
                      <TrackedLink event={["contact_seller", { method: "whatsapp", listing_type: listing.type, listing_id: listing.id }, { name: "Contact", params: { content_category: listing.type, content_ids: [listing.id] } }]} href={waUrl(profile.whatsapp_number)} target="_blank" rel="noreferrer"
                        className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#25D366] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1fb857] sm:flex-none">
                        <MessageCircle className="h-4 w-4" /> WhatsApp
                      </TrackedLink>
                    )}
                    {profile.messenger_link && (
                      <TrackedLink event={["contact_seller", { method: "messenger", listing_type: listing.type, listing_id: listing.id }, { name: "Contact", params: { content_category: listing.type, content_ids: [listing.id] } }]} href={profile.messenger_link} target="_blank" rel="noreferrer"
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-black/10 px-4 text-sm font-medium text-gray-800 transition hover:border-[#d4af37] hover:bg-[#fffaf0]">
                        <MessageCircle className="h-4 w-4 text-blue-500" /> Messenger
                      </TrackedLink>
                    )}
                    {profile.facebook_link && (
                      <TrackedLink event={["contact_seller", { method: "facebook", listing_type: listing.type, listing_id: listing.id }, { name: "Contact", params: { content_category: listing.type, content_ids: [listing.id] } }]} href={profile.facebook_link} target="_blank" rel="noreferrer"
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-black/10 px-4 text-sm font-medium text-gray-800 transition hover:border-[#d4af37] hover:bg-[#fffaf0]">
                        <Facebook className="h-4 w-4 text-blue-700" /> Facebook
                      </TrackedLink>
                    )}
                    {profile.contact_number && (
                      <TrackedLink event={["contact_seller", { method: "call", listing_type: listing.type, listing_id: listing.id }, { name: "Contact", params: { content_category: listing.type, content_ids: [listing.id] } }]} href={`tel:${profile.contact_number}`}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-black/10 px-4 text-sm font-medium text-gray-800 transition hover:border-[#d4af37] hover:bg-[#fffaf0]">
                        <Phone className="h-4 w-4" /> Call
                      </TrackedLink>
                    )}
                  </div>
                </div>
              )}

              {!hasAnyContact && (
                <div className="mt-5 rounded-lg border-l-4 border-red-500 bg-red-50 p-4 text-red-700">
                  <p className="font-bold">Caution:</p>
                  <p className="text-sm">This seller hasn&apos;t added any verifiable contact details yet. Please be cautious and avoid making commitments without proper verification.</p>
                </div>
              )}

              <ListingActions variant="note" listingId={listing.id} sellerId={profile.id} url={pageUrl} shareText={shareText} returnTo={`/perfumes/${username}/${id}`} />

              <div className="mt-3 flex items-center justify-between border-t border-black/5 pt-3">
                <Link href={`/perfumes/${profile.username}`} className="text-sm font-medium text-[#8a6512] hover:underline">See all {profile.display_name ?? profile.username}&apos;s posts &rarr;</Link>
                <ListingActions variant="report" listingId={listing.id} sellerId={profile.id} url={pageUrl} shareText={shareText} returnTo={`/perfumes/${username}/${id}`} />
              </div>
            </div>

          </div>
        </section>

        {/* Crawlable text: gives the page real content for "price in Bangladesh" searches and links up to the hub page. */}
        <section className="mt-8 rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
          <h2 className="font-serif text-xl font-semibold text-[#1a1a1a]">
            {listing.brand} {listing.perfume_name} price in Bangladesh
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-gray-700">
            {profile.display_name ?? profile.username} lists {listing.brand} {listing.perfume_name} as a {typeLabel(listing.type).toLowerCase()}
            {Number.isFinite(priceToShow) ? ` from ৳${priceToShow.toLocaleString("en-US", { maximumFractionDigits: 0 })}` : ""}.
            {isDecant ? " Decants let you try the scent before buying a full bottle." : ""} Ask the seller for the batch code and real photos before you pay.
          </p>
          {catalogPerfume && (() => {
            const notes = [...(catalogPerfume.top_notes ?? []), ...(catalogPerfume.heart_notes ?? []), ...(catalogPerfume.base_notes ?? [])] as string[];
            return (
              <p className="mt-2 text-sm leading-relaxed text-gray-700">
                {notes.length > 0 ? `Notes: ${notes.slice(0, 8).join(", ")}. ` : ""}
                <Link href={`/fragrance/${catalogPerfume.slug}`} className="font-medium text-[#8a6512] hover:underline">
                  Compare all {catalogPerfume.name} sellers and prices in Bangladesh →
                </Link>
              </p>
            );
          })()}
        </section>
      </main>
      <Footer />
    </div>
  );
}