import { ImageResponse } from "next/og";
import { compareSlugs } from "@/lib/compare";
import { ogBottle } from "@/lib/ogBottle";
import { createPublicSupabase } from "@/lib/queries/perfumes";

export const dynamic = "force-dynamic";

const WALL = "#e9e2d7", INK = "#2b2520", GOLD = "#8a6a28";

/** The picture shown when someone shares a compare link: the bottles side by side. */
export async function GET(req: Request) {
  const slugs = compareSlugs(new URL(req.url).searchParams.get("p"));
  const { data } = slugs.length
    ? await createPublicSupabase().from("perfumes").select("slug, name, brand, images").in("slug", slugs).eq("is_hidden", false)
    : { data: [] };
  const rows = slugs.map((s) => data?.find((r) => r.slug === s)).filter((r): r is NonNullable<typeof r> => !!r);
  const width = Math.floor(1100 / Math.max(rows.length, 2)) - 40;
  const photo = Math.min(width, 360);
  const photos = await Promise.all(rows.map((r) => (r.images?.[0] ? ogBottle(r.images[0], photo, 340, "bottom") : null)));
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", background: WALL, color: INK }}>
        <div style={{ display: "flex", marginTop: 34, fontSize: 50, fontWeight: 700 }}>Which one would you pick?</div>
        <div style={{ display: "flex", flex: 1, justifyContent: "center", alignItems: "center" }}>
          {rows.map((r, i) => (
            <div key={r.slug} style={{ display: "flex", flexDirection: "column", alignItems: "center", width, margin: "0 20px" }}>
              <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "center", height: 340 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {photos[i] && <img src={photos[i]} alt="" width={photo} height={340} />}
              </div>
              <div style={{ display: "flex", marginTop: 14, fontSize: 22, color: GOLD }}>{r.brand}</div>
              <div style={{ display: "flex", justifyContent: "center", textAlign: "center", fontSize: rows.length > 2 ? 26 : 32, fontWeight: 700 }}>{r.name}</div>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", justifyContent: "center", width: "100%", padding: "16px 0", background: "#ddd5c9", fontSize: 26, color: GOLD }}>
          Notes and Bangladesh prices: cloudperfumebd.com/compare
        </div>
      </div>
    ),
    { width: 1200, height: 630, headers: { "Cache-Control": "public, max-age=3600, s-maxage=3600" } }
  );
}
