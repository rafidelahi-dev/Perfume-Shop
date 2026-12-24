import { ImageResponse } from "next/og";
import sharp from "sharp";
import { fetchPublicShelf } from "@/lib/publicShelf";
import { cardName } from "@/lib/sellerPass";

export const alt = "A perfume shelf on Cloud PerfumeBD";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

const GOLD = "#d4af37", WALL = "#f3e5c8";

/** The card renderer cannot draw WebP/AVIF, so each bottle becomes a small JPEG, its white background tinted like the wall. */
async function bottle(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    const jpeg = await sharp(Buffer.from(await res.arrayBuffer()))
      .resize(200, 260, { fit: "contain", position: "bottom", background: "#fff" }).flatten({ background: "#fff" })
      .composite([{ input: { create: { width: 200, height: 260, channels: 3, background: WALL } }, blend: "multiply" }])
      .jpeg({ quality: 82 }).toBuffer();
    return `data:image/jpeg;base64,${jpeg.toString("base64")}`;
  } catch {
    return null;
  }
}

export default async function Image({ params }: { params: Promise<{ username: string }> }) {
  const shelf = await fetchPublicShelf((await params).username);
  const withPicture = shelf?.items.filter((i) => i.image).slice(0, 5) ?? [];
  const bottles = (await Promise.all(withPicture.map((i) => bottle(i.image!)))).filter((b) => b !== null);
  const count = shelf?.items.length ?? 0;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: WALL, border: "18px solid #2c1a0e" }}>
        <div style={{ display: "flex", justifyContent: "center", alignItems: "flex-end", height: 350, padding: "0 30px" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {bottles.map((b, i) => <img key={i} src={b} alt="" width={200} height={260} style={{ margin: "0 8px" }} />)}
        </div>
        <div style={{ display: "flex", height: 14, background: "#8a5a33" }} />
        <div style={{ display: "flex", flex: 1, flexDirection: "column", alignItems: "center", justifyContent: "center", background: "#2c1a0e", color: "#fbf3e2" }}>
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
