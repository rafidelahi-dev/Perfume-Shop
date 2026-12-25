import { ImageResponse } from "next/og";
import { ogBottle } from "@/lib/ogBottle";
import { fetchPublicShelf } from "@/lib/publicShelf";
import { cardName } from "@/lib/sellerPass";

export const alt = "A perfume shelf on Cloud PerfumeBD";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

const GOLD = "#8a6a28", WALL = "#e9e2d7", INK = "#2b2520";

export default async function Image({ params }: { params: Promise<{ username: string }> }) {
  const shelf = await fetchPublicShelf((await params).username);
  const withPicture = shelf?.items.filter((i) => i.image).slice(0, 5) ?? [];
  const bottles = (await Promise.all(withPicture.map((i) => ogBottle(i.image!, 200, 260, "bottom")))).filter((b) => b !== null);
  const count = shelf?.items.length ?? 0;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: WALL }}>
        <div style={{ display: "flex", justifyContent: "center", alignItems: "flex-end", height: 368, padding: "0 30px" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {bottles.map((b, i) => <img key={i} src={b} alt="" width={200} height={260} style={{ margin: "0 8px" }} />)}
        </div>
        <div style={{ display: "flex", height: 14, background: "#f8f4ed" }} />
        <div style={{ display: "flex", height: 5, background: "#b8934a" }} />
        <div style={{ display: "flex", flex: 1, flexDirection: "column", alignItems: "center", justifyContent: "center", background: "#ddd5c9", color: INK }}>
          <div style={{ display: "flex", fontSize: 60, fontWeight: 700 }}>{shelf ? `${cardName(shelf.name, shelf.username)}'s shelf` : "Perfume shelves"}</div>
          <div style={{ display: "flex", marginTop: 14, fontSize: 28, color: GOLD }}>
            {shelf ? `${count} perfume${count === 1 ? "" : "s"} · cloudperfumebd.com/shelf/${shelf.username}` : "cloudperfumebd.com"}
          </div>
        </div>
      </div>
    ),
    // Short cache: the shelf changes, and can be made private again.
    { ...size, headers: { "Cache-Control": "public, max-age=300, s-maxage=300" } }
  );
}
