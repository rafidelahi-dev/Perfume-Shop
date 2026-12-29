import React, { useLayoutEffect, useMemo, useRef } from "react";
import { AbsoluteFill, Easing, interpolate, random, useCurrentFrame, useVideoConfig } from "remotion";

// Loop: mist holds "404" (frame 0 = poster), drifts off, the bottle sprays, mist settles back.
export const NOT_FOUND_FRAMES = 240;
const BG = "#0c0a09";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const TAU = Math.PI * 2;

function sample404(width: number, height: number, size: number, cy: number) {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  const g = c.getContext("2d")!;
  g.font = `400 ${size}px Georgia, serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#fff";
  g.fillText("404", width / 2, cy);
  const data = g.getImageData(0, 0, width, height).data;
  const step = Math.max(4, Math.round(size / 80));
  const pts: [number, number][] = [];
  for (let y = 0; y < height; y += step)
    for (let x = 0; x < width; x += step) if (data[(y * width + x) * 4 + 3] > 128) pts.push([x, y]);
  return pts;
}

export const NotFoundLoop: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const wide = width > height;

  const numberSize = wide ? height * 0.52 : width * 0.46;
  const numberY = height * (wide ? 0.3 : 0.27);
  const h = height * 0.36;
  const w = h * 0.62;
  const bottleX = width / 2;
  const floorY = height * 0.92;
  const top = floorY - h * 0.78;
  const nozzleY = floorY - h * 1.02;

  const points = useMemo(() => sample404(width, height, numberSize, numberY), [width, height, numberSize, numberY]);
  const canvas = useRef<HTMLCanvasElement>(null);

  useLayoutEffect(() => {
    const g = canvas.current!.getContext("2d")!;
    g.clearRect(0, 0, width, height);
    g.globalCompositeOperation = "lighter";
    const unit = numberSize / 420;
    const dot = (x: number, y: number, r: number, a: number, warm: number) => {
      if (a <= 0.01) return;
      g.fillStyle = `rgba(${236 - warm * 24},${214 - warm * 39},${160 - warm * 105},${a})`;
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
    };

    points.forEach(([tx, ty], i) => {
      const r1 = random(`a${i}`);
      const r2 = random(`b${i}`);
      const r3 = random(`c${i}`);
      // whole cycles per loop, so frame 240 matches frame 0
      const wobble = TAU * ((frame / NOT_FOUND_FRAMES) * (1 + Math.floor(r1 * 3)) + r2);
      const hx = tx + Math.sin(wobble) * 2.4 * unit;
      const hy = ty + Math.cos(wobble) * 2.4 * unit;

      const leaveAt = 62 + (tx / width) * 50 + r1 * 14; // drifts away, left to right
      const goAt = 140 + r3 * 40; // sprayed from the nozzle
      const arrive = goAt + 34 + r2 * 24;

      let x = hx;
      let y = hy;
      let a = 0.35 + 0.55 * r3;
      if (frame > leaveAt && frame < goAt) {
        const t = interpolate(frame, [leaveAt, leaveAt + 42], [0, 1], clamp);
        x = hx + t * (60 + r2 * 260) * unit + Math.sin(t * 5 + r1 * TAU) * 30 * t * unit;
        y = hy - t * t * (80 + r3 * 220) * unit;
        a *= 1 - t;
      } else if (frame >= goAt && frame < arrive) {
        const t = interpolate(frame, [goAt, arrive], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
        const cx = bottleX + (r1 - 0.5) * width * (wide ? 0.55 : 0.9);
        const cy = nozzleY - height * (0.12 + r2 * 0.3);
        x = (1 - t) * (1 - t) * bottleX + 2 * (1 - t) * t * cx + t * t * hx;
        y = (1 - t) * (1 - t) * nozzleY + 2 * (1 - t) * t * cy + t * t * hy;
        a *= Math.min(1, t * 4);
      }
      const radius = (1.1 + r2 * 1.9) * unit;
      dot(x, y, radius, a, r1);
      dot(x, y, radius * 3.2, a * 0.07, r1);
    });

    // ambient dust
    for (let i = 0; i < 90; i++) {
      const p = (random(`d${i}`) + frame / NOT_FOUND_FRAMES) % 1;
      dot(random(`e${i}`) * width, height * (1 - p), 1.6 * unit, Math.sin(p * Math.PI) * 0.22, 0.5);
    }
  });

  const press = interpolate(frame, [134, 142, 180, 192], [0, 1, 1, 0], clamp);
  const sweep = interpolate(frame, [20, 120], [-1.2, 2.2], clamp);
  const breathe = 0.5 + 0.5 * Math.sin((frame / NOT_FOUND_FRAMES) * TAU);

  const bottle = (
    <g>
      <rect x={bottleX - w * 0.2} y={top - h * 0.24 + press * h * 0.035} width={w * 0.4} height={h * 0.15} rx={w * 0.05} fill="url(#gold)" />
      <rect x={bottleX - w * 0.13} y={top - h * 0.1} width={w * 0.26} height={h * 0.11} fill="url(#gold)" />
      <rect x={bottleX - w / 2} y={top} width={w} height={h * 0.78} rx={w * 0.16} fill="url(#glass)" stroke="rgba(236,214,160,0.55)" strokeWidth={2} />
      <rect x={bottleX - w * 0.43} y={top + h * 0.2} width={w * 0.86} height={h * 0.53} rx={w * 0.11} fill="url(#juice)" />
      <rect x={bottleX - w * 0.22} y={top + h * 0.36} width={w * 0.44} height={h * 0.2} fill="rgba(12,10,9,0.55)" stroke="#d4af37" strokeWidth={1.5} />
      <text x={bottleX} y={top + h * 0.49} textAnchor="middle" fontFamily="Georgia, serif" fontSize={h * 0.09} fill="#ecd6a0">
        ?
      </text>
      <g clipPath="url(#body)">
        <rect x={bottleX - w / 2 + sweep * w} y={top} width={w * 0.16} height={h} fill="rgba(255,255,255,0.14)" />
      </g>
      <rect x={bottleX - w * 0.41} y={top + h * 0.07} width={w * 0.045} height={h * 0.6} rx={w * 0.02} fill="rgba(255,255,255,0.28)" />
    </g>
  );

  return (
    <AbsoluteFill style={{ backgroundColor: BG }}>
      <svg width={width} height={height} style={{ position: "absolute" }}>
        <defs>
          <radialGradient id="glow">
            <stop offset="0%" stopColor="#d4af37" stopOpacity={0.26} />
            <stop offset="100%" stopColor="#d4af37" stopOpacity={0} />
          </radialGradient>
          <linearGradient id="gold" x1="0" x2="1">
            <stop offset="0%" stopColor="#6e5518" />
            <stop offset="35%" stopColor="#f3dfa2" />
            <stop offset="65%" stopColor="#b8922c" />
            <stop offset="100%" stopColor="#57430f" />
          </linearGradient>
          <linearGradient id="glass" x1="0" x2="1">
            <stop offset="0%" stopColor="#fff" stopOpacity={0.16} />
            <stop offset="45%" stopColor="#fff" stopOpacity={0.03} />
            <stop offset="100%" stopColor="#fff" stopOpacity={0.12} />
          </linearGradient>
          <linearGradient id="juice" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#d99a3e" stopOpacity={0.75} />
            <stop offset="100%" stopColor="#5c2f0c" stopOpacity={0.95} />
          </linearGradient>
          <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={BG} stopOpacity={0.6} />
            <stop offset="100%" stopColor={BG} stopOpacity={1} />
          </linearGradient>
          <clipPath id="body">
            <rect x={bottleX - w / 2} y={top} width={w} height={h * 0.78} rx={w * 0.16} />
          </clipPath>
        </defs>
        <ellipse cx={bottleX} cy={floorY - h * 0.45} rx={width * 0.32} ry={height * 0.34} fill="url(#glow)" opacity={0.7 + 0.3 * breathe} />
        <ellipse cx={bottleX} cy={floorY} rx={w * 1.5} ry={h * 0.06} fill="url(#glow)" />
        <g transform={`translate(0 ${floorY * 2}) scale(1 -1)`} opacity={0.35}>
          {bottle}
        </g>
        <rect x={0} y={floorY} width={width} height={height - floorY} fill="url(#fade)" />
        {bottle}
      </svg>
      <canvas ref={canvas} width={width} height={height} style={{ position: "absolute" }} />
    </AbsoluteFill>
  );
};
