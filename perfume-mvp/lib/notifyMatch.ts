import { buildMatchIndex, matchPerfume, type MatchPerfume } from "./shopMatch";

export type NotifyListing = {
  id: string;
  user_id: string;
  brand: string | null;
  perfume_name: string | null;
  type: string | null;
  decant_options: unknown;
  created_at: string;
};
export type OpenRequest = { user_id: string | null; perfume_id: string; request_type: string };

const words = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").match(/[a-z0-9]+/g) ?? [];
export const listingText = (l: Pick<NotifyListing, "brand" | "perfume_name">) => `${l.brand ?? ""} ${l.perfume_name ?? ""}`.trim();
const hasDecant = (l: NotifyListing) => l.type === "decant" || (Array.isArray(l.decant_options) && l.decant_options.length > 0);

/** sure = safe to message people about; possible = only an admin should decide. */
export function matchListings<P extends MatchPerfume>(perfumes: P[], listings: NotifyListing[]) {
  const index = buildMatchIndex(perfumes);
  const byId = new Map(perfumes.map((p) => [p.id, p]));
  const sure = new Map<string, string>(); // listing id -> perfume id
  for (const l of listings) {
    // listings.perfume_id is a leftover that is not a catalogue id, so the name decides.
    const m = matchPerfume(index, listingText(l), l.brand ?? "");
    if (m?.sure) sure.set(l.id, m.perfume.id);
  }
  const usable = (r: OpenRequest, l: NotifyListing) =>
    l.user_id !== r.user_id && (r.request_type !== "decant" || hasDecant(l));
  return {
    sureFor: (r: OpenRequest) => listings.filter((l) => usable(r, l) && sure.get(l.id) === r.perfume_id),
    possibleFor: (r: OpenRequest) => {
      const name = words(byId.get(r.perfume_id)?.name ?? "").filter((w) => w.length > 2);
      if (name.length === 0) return [];
      return listings.filter((l) => {
        if (!usable(r, l) || sure.get(l.id) === r.perfume_id) return false;
        const have = new Set(words(listingText(l)));
        return name.every((w) => have.has(w));
      });
    },
  };
}

/** A guest's typed address, tidied, or null if it cannot be one. */
export function guestEmail(raw: unknown): string | null {
  const e = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  return e.length <= 254 && /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(e) ? e : null;
}

/** A saved search ("hawas viper") fits a listing when every word of it is in the listing's brand + name. */
export function alertFits(alert: { user_id: string | null; query: string; created_at: string }, l: NotifyListing): boolean {
  const q = words(alert.query);
  if (q.length === 0 || l.user_id === alert.user_id || l.created_at <= alert.created_at) return false;
  const have = new Set(words(listingText(l)));
  return q.every((w) => have.has(w));
}
