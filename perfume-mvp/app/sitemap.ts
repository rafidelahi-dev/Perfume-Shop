import { MetadataRoute } from "next";
import { createPublicSupabase } from "@/lib/queries/perfumes";
import { fetchAllRows } from "@/lib/fetchAllRows";

const SITE_URL = "https://www.cloudperfumebd.com";

// Without this the sitemap is frozen at build time and misses perfumes added since the last deploy.
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const supabase = createPublicSupabase();

  const [profiles, listings, blogPosts, perfumes] = await Promise.all([
    fetchAllRows((from, to) =>
      supabase
        .from("profiles")
        .select("username, updated_at")
        .not("username", "is", null)
        .order("id")
        .range(from, to)
    ),
    fetchAllRows((from, to) =>
      supabase
        .from("listings")
        .select("id, updated_at, profiles!inner(username)")
        .eq("is_hidden", false)
        .order("created_at", { ascending: false })
        .order("id")
        .range(from, to)
    ),
    fetchAllRows((from, to) =>
      supabase
        .from("blog_posts")
        .select("slug, updated_at")
        .eq("status", "published")
        .order("published_at", { ascending: false })
        .order("slug")
        .range(from, to)
    ),
    fetchAllRows((from, to) =>
      supabase.from("perfumes").select("slug, updated_at").order("slug").range(from, to)
    ),
  ]);

  // No lastModified on these: a date that is always "now" teaches Google to ignore every date here.
  const staticPages: MetadataRoute.Sitemap = [
    { url: SITE_URL, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/perfumes`, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE_URL}/partials`, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE_URL}/wanted`, changeFrequency: "daily", priority: 0.7 },
    { url: `${SITE_URL}/fragrances`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/scent-match`, changeFrequency: "weekly", priority: 0.7 },
    { url: `${SITE_URL}/compare`, changeFrequency: "weekly", priority: 0.6 },
    { url: `${SITE_URL}/blog`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/faq`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE_URL}/about`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${SITE_URL}/contact-us`, changeFrequency: "monthly", priority: 0.4 },
    { url: `${SITE_URL}/terms`, changeFrequency: "monthly", priority: 0.3 },
    { url: `${SITE_URL}/privacy-policy`, changeFrequency: "monthly", priority: 0.3 },
  ];

  // Empty seller pages stay out until the seller has something listed.
  const sellersWithListings = new Set(
    (listings ?? []).map((l) => (l.profiles as unknown as { username: string } | null)?.username)
  );

  const profilePages: MetadataRoute.Sitemap = (profiles ?? [])
    .filter((p) => p.username && sellersWithListings.has(p.username))
    .map((p) => ({
      url: `${SITE_URL}/perfumes/${p.username}`,
      lastModified: p.updated_at ? new Date(p.updated_at) : undefined,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    }));

  const listingPages: MetadataRoute.Sitemap = (listings ?? [])
    .filter((l) => {
      const p = l.profiles as unknown as { username: string } | null;
      return p?.username;
    })
    .map((l) => {
      const p = l.profiles as unknown as { username: string };
      return {
        url: `${SITE_URL}/perfumes/${p.username}/${l.id}`,
        lastModified: l.updated_at ? new Date(l.updated_at) : undefined,
        changeFrequency: "weekly" as const,
        priority: 0.8,
      };
    });

  const fragrancePages: MetadataRoute.Sitemap = (perfumes ?? []).map((p) => ({
    url: `${SITE_URL}/fragrance/${p.slug}`,
    lastModified: p.updated_at ? new Date(p.updated_at) : undefined,
    changeFrequency: "weekly" as const,
    priority: 0.7,
  }));

  const blogPostPages: MetadataRoute.Sitemap = (blogPosts ?? []).map((p) => ({
    url: `${SITE_URL}/blog/${p.slug}`,
    lastModified: p.updated_at ? new Date(p.updated_at) : undefined,
    changeFrequency: "weekly" as const,
    priority: 0.75,
  }));

  return [...staticPages, ...profilePages, ...listingPages, ...fragrancePages, ...blogPostPages];
}
