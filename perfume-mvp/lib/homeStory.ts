import { createClient } from "@supabase/supabase-js";

/** Which catalogue perfumes the home scroll story shows. Change a slug here to swap a bottle. */
export const HOME_STORY_SLUGS = {
  hero: "french-avenue-liquid-brun", // rich, heavy and widely talked about in Bangladesh right now
  full: "armaf-club-de-nuit-intense-man", // 100 ml scene
  part: "maison-francis-kurkdjian-baccarat-rouge-540", // partial scene: trendy and pricey, so people split it
  dec: ["louis-vuitton-imagination", "afnan-9pm", "dior-sauvage"], // luxury, dupe, designer; keep all three tall so the row looks even
} as const;

export type StoryBottle = { src: string; alt: string };
export type StoryBottles = { hero: StoryBottle; full: StoryBottle; part: StoryBottle; dec: StoryBottle[] };

const CUT = "https://yanubzbhovuwqbazbqfk.supabase.co/storage/v1/object/public/perfume-images/cut/";
// Used only if the database lookup fails or a perfume has no picture yet.
const FALLBACK: Record<string, StoryBottle> = {
  "french-avenue-liquid-brun": { src: `${CUT}5774655e0de376f9bd38ef250e7c2fff.webp`, alt: "French Avenue Liquid Brun bottle" },
  "armaf-club-de-nuit-intense-man": { src: `${CUT}30b9160bcaf792e04d41d2cf5b38c077.webp`, alt: "Armaf Club de Nuit Intense Man bottle" },
  "maison-francis-kurkdjian-baccarat-rouge-540": { src: `${CUT}e8ef17856c656d04e3a7c45162d2b4b2.webp`, alt: "Maison Francis Kurkdjian Baccarat Rouge 540 bottle" },
  "louis-vuitton-imagination": { src: `${CUT}8efc65ac8eed8aa46eedaa071934e28a.webp`, alt: "Louis Vuitton Imagination bottle" },
  "afnan-9pm": { src: `${CUT}863c9b41625b6d650f521b59e7c2fb86.webp`, alt: "Afnan 9pm bottle" },
  "dior-sauvage": { src: `${CUT}ac358999db77412a710a9f424065f64c.webp`, alt: "Dior Sauvage bottle" },
};

export async function loadStoryBottles(): Promise<StoryBottles> {
  const slugs = [HOME_STORY_SLUGS.hero, HOME_STORY_SLUGS.full, HOME_STORY_SLUGS.part, ...HOME_STORY_SLUGS.dec];
  const live: Record<string, StoryBottle> = {};
  try {
    const { data } = await createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!)
      .from("perfumes")
      .select("slug, brand, name, images")
      .in("slug", slugs)
      .eq("is_hidden", false);
    for (const p of data ?? []) {
      const src = (p.images as string[] | null)?.[0];
      if (src) live[p.slug as string] = { src, alt: `${p.brand} ${p.name} bottle` };
    }
  } catch {
    // keep the fallback pictures
  }
  const pick = (slug: string) => live[slug] ?? FALLBACK[slug];
  return {
    hero: pick(HOME_STORY_SLUGS.hero),
    full: pick(HOME_STORY_SLUGS.full),
    part: pick(HOME_STORY_SLUGS.part),
    dec: HOME_STORY_SLUGS.dec.map(pick),
  };
}

/** The home page shelf: 4 shelves of 5, filled one shelf per scroll step. */
export const HOME_SHELF_SLUGS = [
  "french-avenue-liquid-brun", "lattafa-khamrah", "afnan-9pm", "rasasi-hawas", "armaf-club-de-nuit-intense-man",
  "dior-sauvage", "chanel-bleu-de-chanel", "versace-eros", "ysl-black-opium", "jean-paul-gaultier-le-male-elixir",
  "creed-aventus", "tom-ford-ombre-leather", "azzaro-the-most-wanted", "montblanc-explorer", "rayhaan-lion",
  "paco-rabanne-1-million", "nishane-hacivat", "xerjoff-naxos-1861", "lattafa-asad-bourbon", "louis-vuitton-imagination",
];

export type ShelfBottle = StoryBottle & { slug: string };

export async function loadShelfBottles(): Promise<ShelfBottle[]> {
  try {
    const { data } = await createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!)
      .from("perfumes")
      .select("slug, brand, name, images")
      .in("slug", HOME_SHELF_SLUGS)
      .eq("is_hidden", false);
    const found = new Map((data ?? []).map((p) => [p.slug as string, p]));
    return HOME_SHELF_SLUGS.flatMap((slug) => {
      const p = found.get(slug);
      const src = (p?.images as string[] | null)?.[0];
      return p && src ? [{ slug, src, alt: `${p.brand} ${p.name} bottle` }] : [];
    });
  } catch {
    return []; // the section is left out
  }
}
