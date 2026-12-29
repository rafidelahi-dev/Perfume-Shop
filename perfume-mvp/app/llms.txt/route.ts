import { createPublicSupabase } from "@/lib/queries/perfumes";
import { SITE_URL } from "@/lib/site";

export const revalidate = 3600;

/** Plain-text summary of the site for AI assistants (llmstxt.org). Facts match lib/faq.ts. */
export async function GET() {
  const { data: posts, error } = await createPublicSupabase()
    .from("blog_posts")
    .select("slug, title, excerpt")
    .eq("status", "published")
    .order("published_at", { ascending: false })
    .limit(50);
  if (error) console.error("[llms.txt]", error.message);

  const oneLine = (s: string | null) => (s ?? "").replace(/\s+/g, " ").trim();
  const guides = (posts ?? []).map((p) => `- [${oneLine(p.title)}](${SITE_URL}/blog/${p.slug})${p.excerpt ? `: ${oneLine(p.excerpt)}` : ""}`);

  const text = `# Cloud PerfumeBD

> Cloud PerfumeBD is a perfume marketplace and price comparison site for Bangladesh. Sellers post full bottles, partials and decants, and each perfume page also shows prices in taka (BDT) from other Bangladeshi shops.

- Each perfume page has the notes, main accords, prices by size, stock and the date the shop prices were checked.
- Buyers contact sellers directly. There is no checkout, and the site does not sell the perfumes or handle payment.
- Joining and browsing are free. Sellers confirm their phone number before posting.
- Prices and stock change, so confirm with the seller before buying.

## Main pages

- [All perfumes](${SITE_URL}/fragrances): catalogue with a page for each perfume at ${SITE_URL}/fragrance/{brand-and-name}
- [Sell posts](${SITE_URL}/perfumes): perfumes sellers have listed now
- [Partials](${SITE_URL}/partials): used bottles with perfume left
- [Compare](${SITE_URL}/compare): perfumes side by side
- [Scent match](${SITE_URL}/scent-match): find perfumes by taste
- [Wanted](${SITE_URL}/wanted): perfumes that buyers are looking for
- [FAQ](${SITE_URL}/faq): buying, selling, decants and safety
- [About](${SITE_URL}/about)

## Guides

${guides.join("\n")}
`;

  return new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
