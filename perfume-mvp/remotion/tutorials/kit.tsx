import type { CSSProperties, ReactNode } from "react";
import { AbsoluteFill, Easing, Sequence, interpolate, useCurrentFrame } from "remotion";

export const GOLD = "#d4af37";
export const INK = "#1a1a1a";
export const SANS = "'Segoe UI', 'Nirmala UI', system-ui, sans-serif";
export const SERIF = "Georgia, 'Times New Roman', serif";
export const INTRO = 45;
export const OUTRO = 60;

export type Box = { x: number; y: number; w: number; h: number };
export const mid = (b: Box) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
export type Waypoint = { f: number; x: number; y: number; click?: boolean };

const ease = Easing.inOut(Easing.cubic);
const MOVE = 26; // frames a cursor move takes, ending exactly at the waypoint's frame

function cursorAt(path: Waypoint[], frame: number) {
  if (frame <= path[0].f) return path[0];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    if (frame <= b.f) {
      const start = Math.max(a.f, b.f - MOVE);
      const t = ease(interpolate(frame, [start, b.f], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    }
  }
  return path[path.length - 1];
}

/** Fake mouse pointer that glides between waypoints and shows a gold ripple on each click. */
export const Cursor = ({ path }: { path: Waypoint[] }) => {
  const frame = useCurrentFrame();
  const p = cursorAt(path, frame);
  const click = path.find((w) => w.click && frame >= w.f && frame <= w.f + 16);
  const t = click ? (frame - click.f) / 16 : 0;
  return (
    <>
      {click && (
        <div style={{ position: "absolute", left: click.x - 34, top: click.y - 34, width: 68, height: 68, borderRadius: "50%", border: `4px solid ${GOLD}`, background: "rgba(212,175,55,.25)", transform: `scale(${0.2 + t * 0.8})`, opacity: 1 - t, zIndex: 50, pointerEvents: "none" }} />
      )}
      <svg width="30" height="36" viewBox="0 0 24 28" style={{ position: "absolute", left: p.x - 3, top: p.y - 2, zIndex: 60, transform: click && t < 0.4 ? "scale(.88)" : "none", filter: "drop-shadow(0 3px 4px rgba(0,0,0,.35))" }}>
        <path d="M3 2v21l5.6-5.2 3.6 8 3.4-1.6-3.600-7.700H19z" fill="#fff" stroke="#111" strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
    </>
  );
};

/** Characters of `text` typed so far (starts at frame `start`). */
export const typed = (text: string, start: number, frame: number, cps = 12) =>
  text.slice(0, Math.max(0, Math.min(text.length, Math.floor(((frame - start) * cps) / 30))));

/** 1 for ~10 frames after `f` (button press feel), else 0. */
export const pulse = (frame: number, f: number) => (frame >= f && frame < f + 10 ? 1 : 0);

export const Caret = ({ show }: { show: boolean }) => {
  const frame = useCurrentFrame();
  return show && Math.floor(frame / 15) % 2 === 0 ? <span style={{ display: "inline-block", width: 2, height: "1.1em", background: INK, verticalAlign: "text-bottom", marginLeft: 1 }} /> : null;
};

export type Step = { from: number; to: number; text: string };
export const Captions = ({ steps }: { steps: Step[] }) => {
  const frame = useCurrentFrame();
  const i = steps.findIndex((s) => frame >= s.from && frame < s.to);
  if (i < 0) return null;
  const s = steps[i];
  const o = Math.min(interpolate(frame, [s.from, s.from + 8], [0, 1], { extrapolateRight: "clamp" }), interpolate(frame, [s.to - 8, s.to], [1, 0], { extrapolateLeft: "clamp" }));
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 22, display: "flex", justifyContent: "center", opacity: o, transform: `translateY(${(1 - o) * 10}px)`, zIndex: 70 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14, background: "rgba(20,17,12,.92)", color: "#fff", padding: "12px 24px 12px 14px", borderRadius: 999, fontFamily: SANS, fontSize: 24, boxShadow: "0 10px 30px rgba(0,0,0,.35)" }}>
        <span style={{ width: 34, height: 34, borderRadius: "50%", background: GOLD, color: INK, fontWeight: 700, display: "grid", placeItems: "center", fontSize: 18 }}>{i + 1}</span>
        {s.text}
      </div>
    </div>
  );
};

/** Window chrome + URL bar; children are laid out in full-frame coordinates (content starts at y=56). */
export const Browser = ({ url, bg = "#f8f7f3", children }: { url: string; bg?: string; children: ReactNode }) => (
  <AbsoluteFill style={{ background: bg, fontFamily: SANS, color: INK }}>
    {children}
    <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 56, background: "#ecebe6", borderBottom: "1px solid #d9d7cf", display: "flex", alignItems: "center", gap: 10, padding: "0 18px", zIndex: 40 }}>
      {["#ff5f57", "#febc2e", "#28c840"].map((c) => <i key={c} style={{ width: 13, height: 13, borderRadius: "50%", background: c }} />)}
      <div style={{ marginLeft: 18, flex: 1, maxWidth: 560, height: 34, borderRadius: 17, background: "#fff", display: "flex", alignItems: "center", padding: "0 16px", fontSize: 16, color: "#555" }}>🔒&nbsp; {url}</div>
    </div>
  </AbsoluteFill>
);

const Title = ({ title, sub }: { title: string; sub: string }) => {
  const f = useCurrentFrame();
  const o = Math.min(interpolate(f, [0, 12], [0, 1], { extrapolateRight: "clamp" }), interpolate(f, [INTRO - 10, INTRO], [1, 0], { extrapolateLeft: "clamp" }));
  return (
    <AbsoluteFill style={{ background: "radial-gradient(circle at 50% 40%, #3a2f14, #14110c 70%)", alignItems: "center", justifyContent: "center", textAlign: "center", opacity: o }}>
      <div style={{ color: GOLD, letterSpacing: 8, fontSize: 18, fontFamily: SANS, textTransform: "uppercase" }}>Cloud PerfumeBD · How to</div>
      <div style={{ color: "#fff", fontFamily: SERIF, fontSize: 76, marginTop: 18 }}>{title}</div>
      <div style={{ color: "rgba(255,255,255,.65)", fontFamily: SANS, fontSize: 26, marginTop: 14 }}>{sub}</div>
    </AbsoluteFill>
  );
};

const Outro = ({ cta, url }: { cta: string; url: string }) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [0, 14], [0, 1], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ background: "radial-gradient(circle at 50% 40%, #3a2f14, #14110c 70%)", alignItems: "center", justifyContent: "center", textAlign: "center", opacity: o }}>
      <div style={{ color: "#fff", fontFamily: SERIF, fontSize: 60 }}>{cta}</div>
      <div style={{ marginTop: 24, background: GOLD, color: INK, fontFamily: SANS, fontWeight: 700, fontSize: 26, padding: "14px 36px", borderRadius: 999 }}>{url}</div>
    </AbsoluteFill>
  );
};

/** Title card -> scene -> call-to-action card. Scene frames are local (0 = scene start). */
export const Tutorial = ({ title, sub, cta, ctaUrl, Scene, sceneFrames }: { title: string; sub: string; cta: string; ctaUrl: string; Scene: () => ReactNode; sceneFrames: number }) => (
  <AbsoluteFill>
    <Sequence durationInFrames={INTRO}><Title title={title} sub={sub} /></Sequence>
    <Sequence from={INTRO} durationInFrames={sceneFrames}><Scene /></Sequence>
    <Sequence from={INTRO + sceneFrames} durationInFrames={OUTRO}><Outro cta={cta} url={ctaUrl} /></Sequence>
  </AbsoluteFill>
);
export const totalFrames = (sceneFrames: number) => INTRO + sceneFrames + OUTRO;

// ---- shared UI atoms -------------------------------------------------------
export const abs = (b: Box, extra: CSSProperties = {}): CSSProperties => ({ position: "absolute", left: b.x, top: b.y, width: b.w, height: b.h, ...extra });

export const Input = ({ box, value, placeholder, focused, caret, center }: { box: Box; value: string; placeholder: string; focused?: boolean; caret?: boolean; center?: boolean }) => (
  <div style={abs(box, { border: `2px solid ${focused ? INK : "#d1d5db"}`, borderRadius: 10, background: "#fff", display: "flex", alignItems: "center", justifyContent: center ? "center" : "flex-start", padding: "0 14px", fontSize: 19, color: value ? INK : "#9ca3af", boxShadow: focused ? "0 0 0 3px rgba(26,26,26,.12)" : "none", letterSpacing: center ? 6 : 0 })}>
    {value || placeholder}<Caret show={!!caret} />
  </div>
);

export const Button = ({ box, label, pressed, gold, disabled }: { box: Box; label: string; pressed?: boolean; gold?: boolean; disabled?: boolean }) => (
  <div style={abs(box, { borderRadius: 10, background: gold ? GOLD : INK, color: gold ? INK : "#fff", fontWeight: 600, fontSize: 19, display: "flex", alignItems: "center", justifyContent: "center", transform: pressed ? "scale(.96)" : "none", opacity: disabled ? 0.55 : 1, boxShadow: "0 4px 14px rgba(0,0,0,.15)" })}>{label}</div>
);

export const Sidebar = ({ active }: { active: string }) => (
  <div style={{ position: "absolute", left: 0, top: 56, bottom: 0, width: 220, background: "#14110c", padding: "28px 18px", color: "#d6d3c8", fontSize: 18 }}>
    <div style={{ fontFamily: SERIF, color: "#fff", fontSize: 22, marginBottom: 28 }}>Cloud<span style={{ color: GOLD }}>Perfume</span></div>
    {["Overview", "My Listings", "My Profit", "Reviews", "My Articles", "Profile"].map((l) => (
      <div key={l} style={{ padding: "11px 14px", borderRadius: 10, marginBottom: 6, background: l === active ? "rgba(212,175,55,.18)" : "none", color: l === active ? GOLD : undefined, fontWeight: l === active ? 600 : 400 }}>{l}</div>
    ))}
  </div>
);

export const Bottle = ({ size = 120, tint = "#e8d9a8" }: { size?: number; tint?: string }) => (
  <svg width={size} height={size} viewBox="0 0 100 100"><rect x="38" y="6" width="24" height="12" rx="3" fill="#222" /><rect x="44" y="18" width="12" height="8" fill="#9a8a55" /><rect x="22" y="26" width="56" height="66" rx="10" fill={tint} stroke="#b89b3a" strokeWidth="2" /><rect x="30" y="40" width="40" height="26" rx="3" fill="#fff" opacity=".7" /></svg>
);

export const Toast = ({ show, text }: { show: boolean; text: string }) => (
  <div style={{ position: "absolute", right: 28, top: 78, background: "#0f5132", color: "#fff", padding: "14px 22px", borderRadius: 12, fontSize: 20, fontWeight: 600, opacity: show ? 1 : 0, transform: `translateY(${show ? 0 : -12}px)`, zIndex: 45, boxShadow: "0 8px 24px rgba(0,0,0,.25)" }}>✓ {text}</div>
);
