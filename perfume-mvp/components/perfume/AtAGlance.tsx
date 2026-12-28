import { Flame } from "lucide-react";
import type { Glance, GlanceBar } from "@/lib/glance";
import { Accords, L } from "@/lib/lang";

const TRENDING_LABELS = ["Quiet", "Warming up", "Gaining", "Popular", "Hot", "On fire"];

// Bangla for the poll and band labels shown here. Missing = stays English (hours, scores).
const LABEL_BN: Record<string, string> = {
  Quiet: "চুপচাপ", "Warming up": "সাড়া মিলছে", Gaining: "বাড়ছে", Popular: "জনপ্রিয়", Hot: "হট", "On fire": "তুঙ্গে",
  "No ratings yet": "এখনো রেটিং নেই", "No votes yet": "এখনো ভোট নেই",
  Light: "হালকা", Moderate: "মাঝারি", Strong: "কড়া", Beast: "খুব কড়া",
  Overpriced: "দাম বেশি", Fair: "ঠিকঠাক", "Good value": "দামে ভালো", "A steal": "দারুণ সাশ্রয়ী",
  Daytime: "দিন", "Leans day": "দিনে বেশি মানায়", Either: "দিন-রাত", "Leans night": "রাতে বেশি মানায়", Nighttime: "রাত",
  "Very masc.": "খুব পুরুষালি", Masculine: "পুরুষালি", Unisex: "ইউনিসেক্স", Feminine: "মেয়েলি", "Very fem.": "খুব মেয়েলি",
  "Hot summer": "গরমকাল", "Humid / rainy": "বর্ষা / আর্দ্র", Winter: "শীত", "Mild (spring / autumn)": "বসন্ত / শরৎ",
  "Bus / metro": "বাস / মেট্রো", "AC room / office": "এসি রুম / অফিস", Restaurant: "রেস্টুরেন্ট",
  "Outdoors / street": "বাইরে / রাস্তায়", "Wedding / event": "বিয়ে / অনুষ্ঠান", "Jummah / Eid": "জুমা / ঈদ",
};
const Label = ({ en }: { en: string }) => <L en={en} bn={LABEL_BN[en] ?? en} />;

function Row({
  title,
  hint,
  children,
  value,
}: {
  title: React.ReactNode;
  hint?: React.ReactNode;
  children: React.ReactNode;
  value: string;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-widest text-gray-500">
          {title}
          {hint && <span className="ml-2 font-normal normal-case tracking-normal text-gray-400">{hint}</span>}
        </p>
        <p className="text-sm font-semibold text-[#1a1a1a]"><Label en={value} /></p>
      </div>
      {children}
    </div>
  );
}

function Bar({ bar, color }: { bar: GlanceBar; color: string }) {
  const pct = bar.score == null ? 0 : Math.max(4, Math.round(bar.score * 100));
  return (
    <div
      role="meter"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={bar.score == null ? undefined : pct}
      aria-label={bar.label}
      className="h-2.5 w-full overflow-hidden rounded-full bg-gray-100"
    >
      <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

/** True once any of the four bars has real votes behind it. */
export const glanceHasData = (g: Glance) =>
  g.dna.score != null || g.performance.score != null || g.price.score != null || g.trendFlames > 0;

export function AtAGlance({ glance, accords }: { glance: Glance; accords: string[] }) {
  const { dna, performance, price, trendFlames } = glance;
  if (!glanceHasData(glance)) return null; // empty bars read as "nobody cares": show nothing instead
  return (
    <section
      aria-label="At a glance"
      className="space-y-5 rounded-2xl border border-black/5 bg-white p-5 sm:p-6"
    >
      {dna.score != null && <Row
        title={<L en="DNA" bn="ডিএনএ" />}
        hint={<Accords names={accords.slice(0, 3)} />}
        value={dna.label}
      >
        <Bar bar={dna} color="#d4af37" />
      </Row>}

      {performance.score != null && <Row title={<L en="Performance" bn="স্থায়িত্ব ও ছড়ানো" />} value={performance.label}>
        <Bar bar={performance} color="#f59e0b" />
      </Row>}

      {price.score != null && <Row
        title={<L en="Price" bn="দাম" />}
        hint={price.lowPrice != null ? <L en={`from Tk ${Math.round(price.lowPrice).toLocaleString("en-US")}`} bn={`৳${Math.round(price.lowPrice).toLocaleString("bn-BD")} থেকে`} /> : undefined}
        value={price.label}
      >
        <Bar bar={price} color="#10b981" />
      </Row>}

      {trendFlames > 0 && <Row title={<L en="Trending" bn="ট্রেন্ডিং" />} value={TRENDING_LABELS[trendFlames]}>
        <div className="flex justify-between" role="img" aria-label={`${trendFlames} of 5 flames`}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Flame
              key={n}
              size={26}
              className={n <= trendFlames ? "fill-orange-500 text-orange-500" : "text-gray-200"}
            />
          ))}
        </div>
      </Row>}
    </section>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <li className="rounded-full border border-[#d4af37]/40 bg-[#fbf6e3] px-3 py-1 text-sm text-[#1a1a1a]">
      {children}
    </li>
  );
}

/** Season, setting and who it suits: the quick read before the notes and full polls. */
export function BestFor({ glance }: { glance: Glance }) {
  const groups: { title: string; bn: string; items: string[] }[] = [
    { title: "Suits", bn: "যাদের জন্য", items: [glance.gender?.label, glance.timeOfDay?.label].filter((s): s is string => !!s) },
    { title: "Season", bn: "ঋতু", items: glance.climate },
    { title: "Where", bn: "কোথায়", items: glance.places },
  ].filter((g) => g.items.length > 0);

  if (groups.length === 0) return null;
  return (
    <section aria-label="Best for" className="mb-8 rounded-2xl border border-black/5 bg-white p-5 sm:p-6">
      <div className="space-y-4">
        {groups.map((g) => (
          <div key={g.title}>
            <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-gray-500"><L en={g.title} bn={g.bn} /></p>
            <ul className="flex flex-wrap gap-2">
              {g.items.map((i) => (
                <Chip key={i}><Label en={i} /></Chip>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
