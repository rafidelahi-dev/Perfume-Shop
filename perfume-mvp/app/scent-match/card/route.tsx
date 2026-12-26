import { ImageResponse } from "next/og";
import { ogBottle } from "@/lib/ogBottle";
import { createPublicSupabase } from "@/lib/queries/perfumes";
import { styleOf, tasteFromQuery } from "@/lib/taste";

export const dynamic = "force-dynamic";

const WALL = "#e9e2d7", INK = "#2b2520", GOLD = "#8a6a28";

/** The picture shown when someone shares their Scent Match link: the bottles they love and the style that runs through them. */
export async function GET(req: Request) {
  const { love } = tasteFromQuery(new URL(req.url).search);
  const { data } = love.length
    ? await createPublicSupabase().from("perfumes").select("slug, images, accords").in("slug", love)
    : { data: [] };
  const rows = love.map((s) => data?.find((r) => r.slug === s)).filter((r): r is NonNullable<typeof r> => !!r);
  const bottles = (await Promise.all(rows.slice(0, 5).map((r) => (r.images?.[0] ? ogBottle(r.images[0], 190, 250, "bottom") : null)))).filter((b) => b !== null);
  const style = styleOf(rows.map((r) => ({ accords: r.accords ?? [] })));
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: WALL, color: INK }}>
        <div style={{ display: "flex", justifyContent: "center", alignItems: "flex-end", height: 330, padding: "0 30px" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {bottles.map((b, i) => <img key={i} src={b} alt="" width={190} height={250} style={{ margin: "0 10px" }} />)}
        </div>
        <div style={{ display: "flex", height: 5, background: "#b8934a" }} />
        <div style={{ display: "flex", flex: 1, flexDirection: "column", alignItems: "center", justifyContent: "center", background: "#ddd5c9" }}>
          <div style={{ display: "flex", fontSize: 28, color: GOLD }}>My scent style</div>
          <div style={{ display: "flex", marginTop: 10, fontSize: 58, fontWeight: 700, textTransform: "capitalize" }}>
            {style.words.length ? style.words.join(" · ") : "Perfume lover"}
          </div>
          <div style={{ display: "flex", marginTop: 14, fontSize: 26, color: GOLD }}>Find yours: cloudperfumebd.com/scent-match</div>
        </div>
      </div>
    ),
    { width: 1200, height: 630, headers: { "Cache-Control": "public, max-age=3600, s-maxage=3600" } }
  );
}
