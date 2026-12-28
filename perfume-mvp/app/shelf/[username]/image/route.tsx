import { ImageResponse } from "next/og";
import { ogBottle } from "@/lib/ogBottle";
import { fetchPublicShelf } from "@/lib/publicShelf";
import { cardName } from "@/lib/sellerPass";
import { CARD, ROW, gridFor } from "@/lib/shelfCard";

// Never cached for long: the owner can turn sharing off.
export const dynamic = "force-dynamic";

/** The picture renderer centres text that is too long and cuts both ends, so long names are shortened here instead. */
const fit = (t: string, width: number, px: number) => { const max = Math.floor(width / (px * 0.52)); return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t; };

const WALL = "#e9e2d7", INK = "#2b2520", GOLD = "#8a6a28", BAND = "#ddd5c9";

/** A picture of the shelf to save or send in a chat: always one phone screen (2:3), at most 12 bottles, the rest counted. */
export async function GET(req: Request, { params }: { params: Promise<{ username: string }> }) {
  const shelf = await fetchPublicShelf((await params).username);
  if (!shelf) return new Response("Not found", { status: 404 });
  // Bottles with a picture first, so a short card is not full of blanks.
  const items = [...shelf.items].sort((a, b) => Number(!!b.image) - Number(!!a.image));
  // ?max=5 shows only the first few, for a smaller card.
  const max = Number(new URL(req.url).searchParams.get("max"));
  const g = gridFor(max >= 1 ? Math.min(items.length, Math.floor(max)) : items.length);
  const shown = items.slice(0, g.shown);
  const pics = await Promise.all(shown.map((i) => (i.image ? ogBottle(i.image, g.bottleW, g.bottleH, "bottom") : null)));
  const rows = Array.from({ length: g.rows }, (_, r) => shown.slice(r * g.cols, (r + 1) * g.cols).map((it, c) => ({ it, pic: pics[r * g.cols + c] })));
  const owner = cardName(shelf.name, shelf.username);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: WALL, color: INK }}>
        <div style={{ display: "flex", height: CARD.head, flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
          <div style={{ display: "flex", fontSize: 62, fontWeight: 700 }}>{`${owner}'s shelf`}</div>
          <div style={{ display: "flex", marginTop: 8, fontSize: 28, color: GOLD }}>{`${shelf.items.length} perfume${shelf.items.length === 1 ? "" : "s"}`}</div>
        </div>
        <div style={{ display: "flex", flex: 1, flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
          {rows.map((row, r) => (
            <div key={r} style={{ display: "flex", flexDirection: "column", height: g.rowH, width: CARD.w }}>
              <div style={{ display: "flex", justifyContent: "center", flex: 1, paddingTop: ROW.headroom }}>
                {row.map(({ it, pic }, c) => (
                  <div key={c} style={{ display: "flex", alignItems: "flex-end", justifyContent: "center", width: g.cellW }}>
                    {pic
                      // eslint-disable-next-line @next/next/no-img-element
                      ? <img src={pic} alt="" width={g.bottleW} height={g.bottleH} />
                      : <div style={{ display: "flex", width: g.bottleW, height: g.bottleH, alignItems: "flex-end", justifyContent: "center", fontSize: 120, color: "#b9ad9c" }}>{it.name.charAt(0)}</div>}
                  </div>
                ))}
              </div>
              <div style={{ display: "flex", height: ROW.plank, background: "#f8f4ed", borderTop: "3px solid #d9c690", borderBottom: "4px solid #b8934a" }} />
              <div style={{ display: "flex", justifyContent: "center", height: ROW.label, background: BAND }}>
                {row.map(({ it }, c) => (
                  <div key={c} style={{ display: "flex", flexDirection: "column", alignItems: "center", width: g.cellW, paddingTop: 10 }}>
                    <div style={{ display: "flex", width: g.cellW - 24, justifyContent: "center", fontSize: 28, fontWeight: 700, whiteSpace: "nowrap" }}>{fit(it.name, g.cellW - 24, 28)}</div>
                    <div style={{ display: "flex", width: g.cellW - 24, justifyContent: "center", fontSize: 22, color: "#5c5146", whiteSpace: "nowrap" }}>{fit(it.brand, g.cellW - 24, 22)}</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", height: CARD.foot, flexDirection: "column", alignItems: "center", justifyContent: "center", background: WALL }}>
          {g.more > 0 && <div style={{ display: "flex", fontSize: 26, marginBottom: 6 }}>{`+ ${g.more} more on the shelf`}</div>}
          <div style={{ display: "flex", fontSize: 30, color: GOLD }}>{`cloudperfumebd.com/shelf/${shelf.username}`}</div>
        </div>
      </div>
    ),
    { width: CARD.w, height: CARD.h, headers: { "Cache-Control": "public, max-age=300, s-maxage=300" } }
  );
}
