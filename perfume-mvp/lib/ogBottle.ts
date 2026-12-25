import "server-only";
import sharp from "sharp";

/** The share-card renderer cannot draw WebP/AVIF, so a bottle picture is redrawn as a small see-through PNG. Null if it cannot be loaded. */
export async function ogBottle(url: string, width: number, height: number, position: "centre" | "bottom" = "centre"): Promise<string | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    const png = await sharp(Buffer.from(await res.arrayBuffer()))
      .resize(width, height, { fit: "contain", position, background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png({ palette: true }).toBuffer();
    return `data:image/png;base64,${png.toString("base64")}`;
  } catch {
    return null;
  }
}
