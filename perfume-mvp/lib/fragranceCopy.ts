import { typeLabel } from "@/lib/listingUtils";

/** Seeded profiles end with an internal note that visitors should never see. */
export function publicDescription(text: string | null): string {
  return (text ?? "").replace(/\s*Profile pending admin review\.?/i, "").trim();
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
