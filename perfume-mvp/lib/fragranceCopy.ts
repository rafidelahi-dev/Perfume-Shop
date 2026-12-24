import { accordBn } from "@/lib/accordsBn";
import { typeLabel } from "@/lib/listingUtils";

/** Seeded profiles end with an internal note that visitors should never see. */
export function publicDescription(text: string | null): string {
  return (text ?? "").replace(/\s*Profile pending admin review\.?/i, "").trim();
}

const list = (items: string[]) =>
  items.length > 1 ? `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}` : items.join("");

export function fullName(p: { name: string; brand: string }): string {
  return p.name.startsWith(p.brand) ? p.name : `${p.brand} ${p.name}`;
}

const listBn = (items: string[]) => {
  const u = [...new Set(items)].slice(0, 3);
  return u.length > 1 ? `${u.slice(0, -1).join(", ")} ও ${u[u.length - 1]}` : u.join("");
};

/** Bangla summary built from the accords and notes, so it always matches the pyramid. */
export function banglaDescription(
  p: { name: string; brand: string; accords: string[]; top_notes: string[]; heart_notes: string[]; base_notes: string[] },
  info: Record<string, { bn?: string }>
): string {
  const notes = (names: string[]) => listBn(names.map((n) => info[n.trim().toLowerCase()]?.bn ?? n));
  const tiers = [
    ["শুরুতে পাওয়া যায়", notes(p.top_notes)],
    ["মাঝে আসে", notes(p.heart_notes)],
    ["শেষে ত্বকে থেকে যায়", notes(p.base_notes)],
  ].filter(([, n]) => n);
  const parts = tiers.length === 1 ? [`মূল নোট ${tiers[0][1]}।`] : tiers.map(([lead, n]) => `${lead} ${n}।`);
  const accords = listBn(p.accords.map(accordBn));
  if (accords) parts.unshift(`ঘ্রাণের ধরন: ${accords}।`);
  return parts.length > 0 ? `${fullName(p)}। ${parts.join(" ")}` : "";
}

/** Search-result description. Mentions prices only when a priced listing is live. */
export function metaDescription(
  p: {
    name: string;
    brand: string;
    meta_description: string | null;
    accords: string[];
    top_notes: string[];
    heart_notes: string[];
    base_notes: string[];
  },
  hasPrice: boolean
): string {
  // Hand-written descriptions end with a price promise; keep only the scent part before it.
  const written = p.meta_description?.match(/^(.+?)\s*Compare prices(?:, reviews)? and sellers in Bangladesh\.$/)?.[1];
  if (written) {
    return `${written} ${hasPrice ? "See seller prices in Bangladesh." : "See notes or request it in Bangladesh."}`;
  }
  // Seeded templates all promise prices or sellers. Anything else is an admin's own text.
  if (p.meta_description && !/prices from (verified )?sellers|decant prices|decant and bottle prices/i.test(p.meta_description)) {
    return p.meta_description;
  }
  const accords = list(p.accords.slice(0, 3));
  const notes = list([...new Set([...p.top_notes, ...p.heart_notes, ...p.base_notes])].slice(0, 3));
  const scent = [accords && `${accords} scent`, notes && `${accords ? "with " : "notes of "}${notes}`].filter(Boolean).join(" ");
  const tail = hasPrice ? "See seller prices in BDT and full notes." : "See full notes or request it from sellers.";
  return `${fullName(p)} in Bangladesh${scent ? `: ${scent}` : ""}. ${tail}`;
}

/** Answers "Can I buy a decant of X?" from the listings that are live right now. */
export function decantAnswer(name: string, types: (string | null)[]): string {
  if (types.length === 0) {
    return `No live listing on Cloud PerfumeBD is matched to ${name} right now. You can request it on this page to show sellers there is demand.`;
  }
  const labels = [...new Set(types.map((t) => typeLabel(t).toLowerCase()))];
  if (labels.includes("decant")) return `Yes, ${name} is currently listed as a decant on Cloud PerfumeBD.`;
  return `Not right now. ${name} is currently listed on Cloud PerfumeBD as: ${labels.join(", ")}.`;
}
