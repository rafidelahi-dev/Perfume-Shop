import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";

const GOLD = "#d4af37";
const INK = "#1a1a1a";
const STEP = 90; // 3s per step
const STEPS = [
  { n: "01", title: "Browse real sell posts", sub: "Decants, partials & full bottles from Bangladeshi sellers", icon: "bottle" },
  { n: "02", title: "Compare real prices", sub: "See what a fair price looks like before you pay", icon: "chart" },
  { n: "03", title: "Message the seller", sub: "Verified sellers. No middleman. No surprises", icon: "chat" },
] as const;
export const HOW_FRAMES = STEPS.length * STEP + 30;

const Icon = ({ kind, progress }: { kind: string; progress: number }) => {
  const draw = { strokeDasharray: 400, strokeDashoffset: 400 * (1 - progress) };
  const common = { fill: "none", stroke: GOLD, strokeWidth: 3, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, ...draw };
  return (
    <svg width="220" height="220" viewBox="0 0 100 100">
      {kind === "bottle" && (
        <>
          <rect x="30" y="38" width="40" height="48" rx="8" {...common} />
          <rect x="42" y="22" width="16" height="16" rx="3" {...common} />
          <path d="M38 62 H62" {...common} />
        </>
      )}
      {kind === "chart" && (
        <>
          <path d="M16 82 H86" {...common} />
          <path d="M22 70 L40 50 L55 60 L80 28" {...common} />
          <path d="M68 28 H80 V40" {...common} />
        </>
      )}
      {kind === "chat" && (
        <>
          <path d="M20 24 H80 a6 6 0 0 1 6 6 V60 a6 6 0 0 1 -6 6 H46 L30 80 V66 H20 a6 6 0 0 1 -6 -6 V30 a6 6 0 0 1 6 -6 Z" {...common} />
          <path d="M32 42 H68 M32 54 H56" {...common} />
        </>
      )}
    </svg>
  );
};

export const HowItWorks = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const active = Math.min(STEPS.length - 1, Math.floor(frame / STEP));
  const local = frame - active * STEP;
  const s = STEPS[active];

  const enter = spring({ frame: local, fps, config: { damping: 18 } });
  const exit = interpolate(local, [STEP - 12, STEP], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const out = active === STEPS.length - 1 ? 1 : exit;
  const draw = interpolate(local, [4, 36], [0, 1], { extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 70% 30%, #2a2418 0%, ${INK} 70%)`, fontFamily: "Georgia, serif", color: "white" }}>
      <AbsoluteFill style={{ justifyContent: "center", padding: "0 110px", flexDirection: "row", alignItems: "center", gap: 90, opacity: out }}>
        <div style={{ transform: `scale(${0.7 + 0.3 * enter})`, opacity: enter }}>
          <Icon kind={s.icon} progress={draw} />
        </div>
        <div style={{ transform: `translateY(${(1 - enter) * 40}px)`, opacity: enter }}>
          <div style={{ color: GOLD, fontSize: 34, letterSpacing: 8, fontFamily: "Arial, sans-serif" }}>STEP {s.n}</div>
          <div style={{ fontSize: 74, lineHeight: 1.1, marginTop: 16, fontWeight: 300 }}>{s.title}</div>
          <div style={{ fontSize: 30, marginTop: 22, color: "rgba(255,255,255,.65)", fontFamily: "Arial, sans-serif", fontWeight: 300, maxWidth: 760 }}>{s.sub}</div>
        </div>
      </AbsoluteFill>
      {/* progress dots */}
      <div style={{ position: "absolute", bottom: 48, left: 0, right: 0, display: "flex", justifyContent: "center", gap: 16 }}>
        {STEPS.map((_, i) => (
          <div key={i} style={{ width: i === active ? 56 : 14, height: 14, borderRadius: 7, background: i === active ? GOLD : "rgba(255,255,255,.25)" }} />
        ))}
      </div>
    </AbsoluteFill>
  );
};
