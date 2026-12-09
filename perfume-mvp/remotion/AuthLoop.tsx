import { AbsoluteFill, Img, interpolate, random, spring, useCurrentFrame, useVideoConfig } from "remotion";

// Sign-up/login panel loop: a bottle becomes a sell post, goes live, then shows up in a search.
// 10s at 30fps; fades to the bare background at the end so it loops without a jump.
export const AUTH_FRAMES = 300;

const GOLD = "#d4af37";
const AMBER = "#f1cf74";
const OUD = "#14100c";
const SANS = "'Segoe UI', 'Nirmala UI', system-ui, sans-serif";
const SERIF = "Georgia, 'Times New Roman', serif";
const BOTTLE =
  "https://yanubzbhovuwqbazbqfk.supabase.co/storage/v1/object/public/perfume-images/1792998891571-96fd9192-9044-4eec-816b-4f4f46732fe6.avif";
const QUERY = "hawas black price in bangladesh";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

export const AuthLoop = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Whole-scene fade out at the end, so frame 299 -> 0 is background to background.
  const sceneOut = interpolate(frame, [278, 298], [1, 0], clamp);

  // Beat A: the sell-post card rises.
  const cardIn = spring({ frame: frame - 8, fps, config: { damping: 16, mass: 0.9 } });
  // Beat C: the card lifts away, the search takes over.
  const cardOut = interpolate(frame, [165, 190], [0, 1], clamp);
  const cardY = interpolate(cardIn, [0, 1], [120, 0]) - cardOut * 140;
  const cardOpacity = cardIn * (1 - cardOut);

  const rows = [
    { size: "5 ml", price: "৳450" },
    { size: "10 ml", price: "৳850" },
  ];
  const live = spring({ frame: frame - 128, fps, config: { damping: 11 } });

  const searchIn = spring({ frame: frame - 182, fps, config: { damping: 18 } });
  const typed = QUERY.slice(0, Math.max(0, Math.floor((frame - 192) / 1.3)));
  const resultIn = spring({ frame: frame - 236, fps, config: { damping: 16 } });
  const caret = Math.floor(frame / 8) % 2 === 0 && frame < 236;

  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 40%, #2b2216 0%, ${OUD} 68%)`, fontFamily: SANS, color: "#fff" }}>
      {/* atomizer mist: one spray burst as the card arrives, then a slow drift */}
      {Array.from({ length: 46 }).map((_, i) => {
        const angle = -Math.PI / 2 + (random(`a${i}`) - 0.5) * 2.2;
        const speed = 3 + random(`v${i}`) * 7;
        const t = Math.max(0, frame - 4 - random(`d${i}`) * 10);
        const dist = speed * 60 * (1 - Math.exp(-t / 22)) + t * 0.25;
        const life = interpolate(t, [0, 12, 200, 270], [0, 0.85, 0.35, 0], clamp);
        const size = 2 + random(`s${i}`) * 6;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: 540 + Math.cos(angle) * dist,
              top: 580 + Math.sin(angle) * dist,
              width: size,
              height: size,
              borderRadius: "50%",
              background: `radial-gradient(circle, #fff6cf 0%, ${GOLD} 60%, transparent 100%)`,
              boxShadow: `0 0 14px rgba(212,175,55,.7)`,
              opacity: life * sceneOut,
            }}
          />
        );
      })}

      {/* Beat A + B: the sell post */}
      <div
        style={{
          position: "absolute",
          left: 290,
          top: 130,
          width: 500,
          opacity: cardOpacity * sceneOut,
          transform: `translateY(${cardY}px) scale(${0.94 + cardIn * 0.06})`,
          background: "#fbf8f2",
          color: "#1a1a1a",
          borderRadius: 34,
          overflow: "hidden",
          boxShadow: "0 40px 90px rgba(0,0,0,.55)",
        }}
      >
        <div style={{ height: 330, background: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Img src={BOTTLE} style={{ height: 290, objectFit: "contain", transform: `scale(${1.04 - cardIn * 0.04})` }} />
        </div>
        <div style={{ padding: "26px 34px 30px" }}>
          <div style={{ fontSize: 22, color: "#8a8178" }}>Rasasi</div>
          <div style={{ fontFamily: SERIF, fontSize: 46, lineHeight: 1.1, marginTop: 4 }}>Hawas Black</div>
          <div style={{ marginTop: 20, display: "flex", flexDirection: "column", gap: 10 }}>
            {rows.map((r, i) => {
              const p = spring({ frame: frame - 62 - i * 18, fps, config: { damping: 15 } });
              return (
                <div
                  key={r.size}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: 27,
                    padding: "12px 18px",
                    borderRadius: 16,
                    background: "#f1ebe0",
                    opacity: p,
                    transform: `translateX(${(1 - p) * -40}px)`,
                  }}
                >
                  <span>{r.size}</span>
                  <span style={{ fontWeight: 600 }}>{r.price}</span>
                </div>
              );
            })}
          </div>
        </div>
        {/* "Live" stamp */}
        <div
          style={{
            position: "absolute",
            top: 24,
            right: 24,
            padding: "10px 20px",
            borderRadius: 999,
            background: GOLD,
            color: OUD,
            fontSize: 22,
            fontWeight: 700,
            opacity: live,
            transform: `scale(${0.6 + live * 0.4}) rotate(${(1 - live) * -12}deg)`,
          }}
        >
          Live
        </div>
      </div>

      {/* Beat C: someone searches, your post is the answer */}
      <div style={{ position: "absolute", left: 120, top: 240, width: 840, opacity: searchIn * sceneOut, transform: `translateY(${(1 - searchIn) * 60}px)` }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 18,
            height: 92,
            padding: "0 34px",
            borderRadius: 999,
            background: "rgba(255,255,255,.08)",
            border: "1.5px solid rgba(255,255,255,.18)",
            fontSize: 32,
          }}
        >
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,.6)" strokeWidth="2.4">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" />
          </svg>
          <span>{typed}</span>
          {caret && <span style={{ width: 3, height: 38, background: AMBER, marginLeft: -12 }} />}
        </div>

        <div
          style={{
            marginTop: 40,
            padding: "30px 36px",
            borderRadius: 28,
            background: "rgba(255,255,255,.05)",
            border: `1.5px solid rgba(212,175,55,${0.25 + resultIn * 0.45})`,
            boxShadow: `0 0 ${resultIn * 60}px rgba(212,175,55,.18)`,
            opacity: resultIn,
            transform: `translateY(${(1 - resultIn) * 30}px)`,
          }}
        >
          <div style={{ fontSize: 22, color: "rgba(255,255,255,.55)" }}>cloudperfumebd.com › perfumes › you</div>
          <div style={{ fontFamily: SERIF, fontSize: 36, color: AMBER, marginTop: 10, lineHeight: 1.25 }}>
            Rasasi Hawas Black Price in Bangladesh (৳450) — Decant
          </div>
          <div style={{ fontSize: 24, color: "rgba(255,255,255,.7)", marginTop: 12, lineHeight: 1.45 }}>
            Decant price in Bangladesh: from ৳450, sold by you. Contact the seller directly.
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
