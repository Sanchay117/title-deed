import type { CSSProperties, ReactNode } from "react";
import { AbsoluteFill, Img, interpolate, random, staticFile, useCurrentFrame } from "remotion";
import { fonts, ink } from "../theme.ts";
import { clamp, easeInOut, easeOut, ramp } from "./kit.tsx";

const FIBRE = `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='600' height='600'><filter id='f'><feTurbulence type='fractalNoise' baseFrequency='.012 .09' numOctaves='4' seed='7'/><feColorMatrix values='0 0 0 0 .55  0 0 0 0 .4  0 0 0 0 .25  0 0 0 .22 0'/></filter><rect width='100%' height='100%' filter='url(%23f)'/></svg>")`;
const SPECK = `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='300' height='300'><filter id='s'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' seed='3'/><feColorMatrix values='0 0 0 0 .35  0 0 0 0 .25  0 0 0 0 .15  0 0 0 -2.2 1.35'/></filter><rect width='100%' height='100%' filter='url(%23s)'/></svg>")`;

/** Patra: warm palm-leaf paper with long fibres. `age` (0 to 1) browns it toward the edges. */
export function Paper({ age = 0, children }: { age?: number; children?: ReactNode }) {
  return (
    <AbsoluteFill style={{ background: ink.patra }}>
      <AbsoluteFill style={{ backgroundImage: FIBRE, opacity: 0.9 }} />
      <AbsoluteFill style={{ backgroundImage: SPECK, opacity: 0.35 }} />
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 75% 70% at 50% 48%, transparent 55%, rgba(138,64,34,${0.18 + 0.32 * age}) 100%)` }} />
      {age > 0 && <AbsoluteFill style={{ background: `radial-gradient(circle at 78% 22%, rgba(176,88,47,${0.16 * age}) 0, transparent 18%), radial-gradient(circle at 16% 80%, rgba(138,64,34,${0.14 * age}) 0, transparent 22%)`, mixBlendMode: "multiply" }} />}
      {children}
    </AbsoluteFill>
  );
}

/** Kansa at night: dark bronze, one warm glow, a faint ledger of lines. */
export function Night({ glow = "70% 30%", children }: { glow?: string; children?: ReactNode }) {
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse 60% 55% at ${glow}, rgba(176,88,47,.22), transparent 70%), linear-gradient(180deg, ${ink.kansa} 0%, ${ink.night} 100%)` }}>
      <AbsoluteFill style={{ backgroundImage: FIBRE, opacity: 0.25, mixBlendMode: "screen" }} />
      {children}
    </AbsoluteFill>
  );
}

/** One of the engraved scenes, full frame, drifting slowly from one framing to another. */
export function Engraving({ src, frames, from = [50, 50, 1.04], to = [50, 50, 1.12], shade = 0.4, style }: { src: string; frames: number; from?: [number, number, number]; to?: [number, number, number]; shade?: number; style?: CSSProperties }) {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [0, frames], [0, 1], { ...clamp, easing: easeInOut });
  const x = from[0] + (to[0] - from[0]) * p;
  const y = from[1] + (to[1] - from[1]) * p;
  const s = from[2] + (to[2] - from[2]) * p;
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <Img src={staticFile(`img/${src}`)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", transformOrigin: `${x}% ${y}%`, transform: `scale(${s})`, ...style }} />
      {shade > 0 && <AbsoluteFill style={{ background: `rgba(26,18,11,${shade})` }} />}
    </AbsoluteFill>
  );
}

/** A camera over a stage of natural size: keyframes of [frame, x, y, scale], where (x, y) is the
 *  stage point brought to the centre of the screen. */
export function Cam({ keys: k, children, w = 1920, h = 1080 }: { keys: [number, number, number, number][]; children: ReactNode; w?: number; h?: number }) {
  const frame = useCurrentFrame();
  const f = k.map((x) => x[0]);
  const ease = { ...clamp, easing: easeInOut };
  const x = k.length > 1 ? interpolate(frame, f, k.map((x) => x[1]), ease) : k[0][1];
  const y = k.length > 1 ? interpolate(frame, f, k.map((x) => x[2]), ease) : k[0][2];
  const s = k.length > 1 ? interpolate(frame, f, k.map((x) => x[3]), ease) : k[0][3];
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: w, height: h, transformOrigin: "0 0", transform: `translate(${960 - x * s}px, ${540 - y * s}px) scale(${s})` }}>{children}</div>
    </AbsoluteFill>
  );
}

/** A real screenshot of the live site, 1920 x 1080 CSS pixels (captured at 2x). */
export function Screen({ name, style }: { name: string; style?: CSSProperties }) {
  return <Img src={staticFile(`screens/${name}.png`)} style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, ...style }} />;
}

/** Height of the Browser's address bar, in stage pixels. */
export const BAR_H = 64;

/** A browser window round a real screenshot: 1920 wide, the address bar on top. */
export function Browser({ name, url = "title-deed.vercel.app", children }: { name: string; url?: string; children?: ReactNode }) {
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080 + BAR_H, borderRadius: 18, overflow: "hidden", background: ink.night, boxShadow: "0 50px 120px rgba(0,0,0,.55), 0 0 0 1px rgba(226,192,138,.18)" }}>
      <div style={{ height: BAR_H, display: "flex", alignItems: "center", gap: 12, padding: "0 26px", background: "#241911", borderBottom: "1px solid rgba(226,192,138,.14)" }}>
        {["#c8433f", "#d9a54a", "#3f8a72"].map((c) => (
          <span key={c} style={{ width: 16, height: 16, borderRadius: 8, background: c, opacity: 0.85 }} />
        ))}
        <div style={{ marginLeft: 40, flex: "0 0 760px", height: 38, borderRadius: 19, background: "rgba(255,255,255,.06)", display: "flex", alignItems: "center", gap: 12, padding: "0 20px", fontFamily: fonts.mono, fontSize: 21, color: ink.onKansa }}>
          <svg width={14} height={18} viewBox="0 0 14 18">
            <rect x={1} y={8} width={12} height={9} rx={2} fill={ink.dimOnKansa} />
            <path d="M3.5 8 V5.5 a3.5 3.5 0 0 1 7 0 V8" fill="none" stroke={ink.dimOnKansa} strokeWidth={2} />
          </svg>
          {url}
        </div>
      </div>
      <div style={{ position: "relative", width: 1920, height: 1080 }}>
        <Screen name={name} />
        {children}
      </div>
    </div>
  );
}

/** The address of what we are looking at, as a small pill: this is the real site. */
export function UrlPill({ text = "title-deed.vercel.app", at = 0, style }: { text?: string; at?: number; style?: CSSProperties }) {
  const frame = useCurrentFrame();
  const p = ramp(frame, at, 16);
  return (
    <div style={{ position: "absolute", left: 60, top: 48, display: "flex", alignItems: "center", gap: 14, padding: "12px 22px 12px 16px", borderRadius: 999, background: "rgba(26,18,11,.86)", border: `1px solid ${ink.kansa2}`, boxShadow: "0 12px 40px rgba(0,0,0,.35)", opacity: p, transform: `translateY(${(1 - p) * -14}px)`, zIndex: 30, ...style }}>
      <span style={{ width: 12, height: 12, borderRadius: 6, background: ink.patina, boxShadow: `0 0 12px ${ink.patina}` }} />
      <span style={{ fontFamily: fonts.mono, fontSize: 22, color: ink.onKansa, letterSpacing: 0.5 }}>{text}</span>
      <span style={{ fontFamily: fonts.mono, fontSize: 15, color: ink.dimOnKansa, letterSpacing: 2, textTransform: "uppercase" }}>live</span>
    </div>
  );
}

/** The site's rubber stamp: a word in Rozha One inside a rounded border, inked unevenly. */
export function Stamp({ word, color = ink.lac, size = 64, style }: { word: string; color?: string; size?: number; style?: CSSProperties }) {
  return (
    <span
      style={{
        display: "inline-block",
        fontFamily: fonts.display,
        fontSize: size,
        lineHeight: 1.05,
        color,
        padding: `${size * 0.1}px ${size * 0.32}px ${size * 0.04}px`,
        border: `${Math.max(3, size * 0.07)}px solid ${color}`,
        borderRadius: size * 0.18,
        whiteSpace: "nowrap",
        maskImage: SPECK.replace("-2.2 1.35", "-1.6 1.7"),
        WebkitMaskImage: SPECK.replace("-2.2 1.35", "-1.6 1.7"),
        maskSize: "300px 300px",
        ...style,
      }}
    >
      {word}
    </span>
  );
}

/** The Leiden plates, simplified: five plates fanned on one ring, the seal at the front. */
export function Glyph({ size = 40, ring = ink.kansa, plate = "#f1e2c4", gap = ink.tamra, style }: { size?: number; ring?: string; plate?: string; gap?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} style={style}>
      <path d="M8.5 26 A11.5 5 0 0 1 31.5 26" fill="none" stroke={ring} strokeWidth={2.6} />
      <g fill={plate} stroke={gap} strokeWidth={1.1}>
        {[-48, 48, -24, 24, 0].map((r) => (
          <rect key={r} x={17.3} y={8.5} width={5.4} height={18} rx={1} transform={`rotate(${r} 20 26)`} />
        ))}
      </g>
      <path d="M8.5 26 A11.5 5 0 0 0 31.5 26" fill="none" stroke={ring} strokeWidth={2.6} />
      <circle cx={20} cy={31} r={4.4} fill={ring} />
      <circle cx={20} cy={31} r={2.3} fill={plate} />
    </svg>
  );
}

/** The site's mark: the glyph on a copper disc. */
export function Mark({ size = 64, style }: { size?: number; style?: CSSProperties }) {
  return (
    <div style={{ width: size, height: size, borderRadius: size / 2, background: ink.tamra, display: "flex", alignItems: "center", justifyContent: "center", ...style }}>
      <Glyph size={size} />
    </div>
  );
}

/** A lac seal: a pressed red blob with the glyph in gold and its name round the rim. */
export function Seal({ size = 220, label = "ML-DSA-87", seed = "seal", style }: { size?: number; label?: string; seed?: string; style?: CSSProperties }) {
  const r = 100;
  const pts = Array.from({ length: 28 }, (_, i) => {
    const a = (i / 28) * Math.PI * 2;
    const k = r * (0.93 + 0.07 * random(`${seed}${i}`));
    return `${110 + k * Math.cos(a)},${110 + k * Math.sin(a)}`;
  });
  const id = `rim-${seed}`;
  return (
    <svg viewBox="0 0 220 220" width={size} height={size} style={{ overflow: "visible", ...style }}>
      <defs>
        <radialGradient id={`lac-${seed}`} cx="38%" cy="32%" r="75%">
          <stop offset="0" stopColor="#c8433f" />
          <stop offset=".55" stopColor={ink.lac} />
          <stop offset="1" stopColor={ink.lacInk} />
        </radialGradient>
        <path id={id} d="M110 110 m-66 0 a66 66 0 1 1 132 0 a66 66 0 1 1 -132 0" />
      </defs>
      <polygon points={pts.join(" ")} fill={`url(#lac-${seed})`} style={{ filter: "drop-shadow(0 10px 18px rgba(0,0,0,.45))" }} />
      <circle cx={110} cy={110} r={80} fill="none" stroke="rgba(0,0,0,.28)" strokeWidth={5} />
      <circle cx={110} cy={110} r={78} fill="none" stroke="rgba(255,190,160,.18)" strokeWidth={2} />
      <text fontFamily={fonts.mono} fontSize={15} fontWeight={500} letterSpacing={5} fill={ink.gold} opacity={0.92}>
        <textPath href={`#${id}`} startOffset="0" textLength={2 * Math.PI * 66 - 6} lengthAdjust="spacing">
          {`${label} · ${label} · `}
        </textPath>
      </text>
      <g transform="translate(70 66) scale(2)">
        <Glyph size={40} ring={ink.gold} plate={ink.gold} gap={ink.lacInk} />
      </g>
    </svg>
  );
}

/** A mouse pointer that glides between points and clicks. keys: [frame, x, y]; clicks: frames. */
export function Cursor({ path, clicks = [] }: { path: [number, number, number][]; clicks?: number[] }) {
  const frame = useCurrentFrame();
  const f = path.map((p) => p[0]);
  const x = interpolate(frame, f, path.map((p) => p[1]), { ...clamp, easing: easeInOut });
  const y = interpolate(frame, f, path.map((p) => p[2]), { ...clamp, easing: easeInOut });
  const last = path[path.length - 1][0];
  const show = interpolate(frame, [path[0][0] - 6, path[0][0], last, last + 8], [0, 1, 1, 0], clamp);
  const press = clicks.some((c) => frame >= c && frame < c + 5);
  return (
    <div style={{ position: "absolute", left: x, top: y, zIndex: 40, opacity: show, pointerEvents: "none" }}>
      {clicks.map((c) => {
        const t = frame - c;
        if (t < 0 || t > 18) return null;
        const p = t / 18;
        return <div key={c} style={{ position: "absolute", left: -30 * (0.4 + p), top: -30 * (0.4 + p), width: 60 * (0.4 + p), height: 60 * (0.4 + p), borderRadius: "50%", border: `3px solid ${ink.gold}`, opacity: 1 - p }} />;
      })}
      <svg width={34} height={46} viewBox="0 0 34 46" style={{ transform: `scale(${press ? 0.88 : 1})`, transformOrigin: "0 0", filter: "drop-shadow(0 4px 6px rgba(0,0,0,.4))" }}>
        <path d="M2 2 L2 38 L11 29 L17 43 L24 40 L18 27 L31 27 Z" fill="#fffaf0" stroke="#1a120b" strokeWidth={2.4} strokeLinejoin="round" />
      </svg>
    </div>
  );
}

/** A box drawn round something on screen, the line running round once, then a soft glow. */
export function Ring({ box, at, color = ink.tamra, pad = 8, radius = 10, width = 4, out }: { box: { x: number; y: number; w: number; h: number }; at: number; color?: string; pad?: number; radius?: number; width?: number; out?: number }) {
  const frame = useCurrentFrame();
  const x = box.x - pad;
  const y = box.y - pad;
  const w = box.w + pad * 2;
  const h = box.h + pad * 2;
  const len = 2 * (w + h);
  const p = interpolate(frame, [at, at + 14], [0, 1], { ...clamp, easing: easeOut });
  const fade = out === undefined ? 1 : interpolate(frame, [out, out + 10], [1, 0], clamp);
  if (p <= 0 || fade <= 0) return null;
  return (
    <svg style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, overflow: "visible", opacity: fade, pointerEvents: "none" }}>
      <rect x={x} y={y} width={w} height={h} rx={radius} fill={color} fillOpacity={0.08 * p} stroke={color} strokeWidth={width} strokeDasharray={len} strokeDashoffset={len * (1 - p)} style={{ filter: `drop-shadow(0 0 ${8 * p}px ${color})` }} />
    </svg>
  );
}

/** A note in the margin, joined to what it explains by a short line. */
export function Note({ x, y, at, children, color = ink.gold, align = "left", line = 60, size = 30, width = 420 }: { x: number; y: number; at: number; children: ReactNode; color?: string; align?: "left" | "right"; line?: number; size?: number; width?: number }) {
  const frame = useCurrentFrame();
  const p = ramp(frame, at, 14);
  const q = ramp(frame, at + 6, 16);
  const dir = align === "left" ? 1 : -1;
  return (
    <div style={{ position: "absolute", left: x, top: y, pointerEvents: "none", zIndex: 20 }}>
      <div style={{ position: "absolute", left: align === "left" ? 0 : -line * p, top: 0, width: line * p, height: 3, background: color, borderRadius: 2 }} />
      <div style={{ position: "absolute", left: align === "left" ? line + 14 : undefined, right: align === "right" ? line + 14 : undefined, top: -size * 0.72, width, textAlign: align, opacity: q, transform: `translateX(${(1 - q) * 18 * dir}px)`, fontFamily: fonts.text, fontWeight: 600, fontSize: size, lineHeight: 1.15, color, textShadow: "0 2px 14px rgba(0,0,0,.55)" }}>{children}</div>
    </div>
  );
}

/** Copper text cut by hand into the screen's corner: who is speaking, where. */
export function Tag({ eyebrow, title, at = 0, dark = true, style }: { eyebrow: string; title: string; at?: number; dark?: boolean; style?: CSSProperties }) {
  const frame = useCurrentFrame();
  const p = ramp(frame, at, 18);
  return (
    <div style={{ position: "absolute", left: 96, top: 84, opacity: p, transform: `translateY(${(1 - p) * 16}px)`, ...style }}>
      <div style={{ fontFamily: fonts.mono, fontWeight: 500, fontSize: 19, letterSpacing: 3.2, textTransform: "uppercase", color: dark ? ink.gold : ink.tamra }}>{eyebrow}</div>
      <div style={{ marginTop: 10, fontFamily: fonts.display, fontSize: 52, lineHeight: 1.05, color: dark ? ink.onKansa : ink.onPatra }}>{title}</div>
    </div>
  );
}

/** Eases in from 0 at `at` over `dur`, with a little overshoot. */
export function pop(frame: number, at: number, dur = 14) {
  const t = interpolate(frame, [at, at + dur], [0, 1], clamp);
  return t === 0 ? 0 : t === 1 ? 1 : 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
}
