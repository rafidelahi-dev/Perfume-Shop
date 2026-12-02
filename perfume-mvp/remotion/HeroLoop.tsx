import { AbsoluteFill, Img, interpolate, random, staticFile, useCurrentFrame } from "remotion";

// 6 slides x 60f = 12s seamless loop. Crossfade wraps last -> first so the video loops with no jump.
const SLIDES = [8, 12, 15, 18, 20, 22].map((n) => staticFile(`Background/${n}.webp`));
const SLIDE = 60;
export const HERO_FRAMES = SLIDES.length * SLIDE;
const FADE = 20;
const PARTICLES = 36;

export const HeroLoop = () => {
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill style={{ background: "#f8f7f3" }}>
      {SLIDES.map((src, i) => {
        const center = i * SLIDE + SLIDE / 2;
        const raw = Math.abs(frame - center);
        const d = Math.min(raw, HERO_FRAMES - raw); // circular distance
        const opacity = interpolate(d, [SLIDE / 2, SLIDE / 2 + FADE], [1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        if (opacity === 0) return null;
        // signed circular offset keeps the Ken Burns motion continuous through the wrap
        let t = frame - center;
        if (t > HERO_FRAMES / 2) t -= HERO_FRAMES;
        if (t < -HERO_FRAMES / 2) t += HERO_FRAMES;
        const scale = 1.12 + t * 0.0009;
        const x = t * -0.35;
        return (
          <AbsoluteFill key={src} style={{ opacity }}>
            <Img src={src} style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${scale}) translateX(${x}px)` }} />
          </AbsoluteFill>
        );
      })}

      {/* gold dust rising; period divides HERO_FRAMES so it loops cleanly */}
      {Array.from({ length: PARTICLES }).map((_, i) => {
        const x = random(`x${i}`) * 1280;
        const size = 3 + random(`s${i}`) * 7;
        const cycles = 1 + Math.floor(random(`c${i}`) * 3);
        const phase = random(`p${i}`);
        const p = (((frame / HERO_FRAMES) * cycles + phase) % 1 + 1) % 1;
        const y = 760 - p * 840;
        const o = Math.sin(p * Math.PI) * 0.75;
        const sway = Math.sin((frame / HERO_FRAMES) * Math.PI * 2 * cycles + i) * 18;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x + sway,
              top: y,
              width: size,
              height: size,
              borderRadius: "50%",
              background: "radial-gradient(circle, #fff3b0 0%, #d4af37 60%, transparent 100%)",
              opacity: o,
              filter: "blur(0.5px)",
              boxShadow: "0 0 12px rgba(212,175,55,.8)",
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};
