import { createContext, useContext, type CSSProperties, type ReactNode } from "react";
import { AbsoluteFill, Audio, Easing, interpolate, random, Sequence, staticFile, useCurrentFrame } from "remotion";
import { fonts, ink } from "../theme.ts";

export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
export const easeOut = Easing.bezier(0.16, 1, 0.3, 1);
export const easeInOut = Easing.bezier(0.65, 0, 0.35, 1);
export const easeIn = Easing.bezier(0.5, 0, 0.75, 0);

/** 0 to 1 over `dur` frames starting at `at`, eased. */
export function ramp(frame: number, at: number, dur = 18, easing = easeOut) {
  return interpolate(frame, [at, at + dur], [0, 1], { ...clamp, easing });
}

/** Eases a value along keyframes [frame, value], holding the ends. */
export function keys(f: number, k: [number, number][], easing = easeInOut) {
  if (k.length === 1) return k[0][1];
  return interpolate(
    f,
    k.map((x) => x[0]),
    k.map((x) => x[1]),
    { ...clamp, easing },
  );
}

/** Slides up into place, as a plate set down on a table. Never a plain fade. */
export function rise(frame: number, at: number, dur = 16, dist = 26): CSSProperties {
  const p = ramp(frame, at, dur);
  return { opacity: Math.min(1, p * 2), transform: `translateY(${(1 - p) * dist}px)` };
}

const NOISE = `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='260' height='260'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1  0 0 0 0 .9  0 0 0 0 .78  0 0 0 .5 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>")`;

/** Fine film grain over everything, moving every other frame, and a warm dark edge. */
export function Grain({ amount = 0.05, edge = 0.4 }: { amount?: number; edge?: number }) {
  const frame = useCurrentFrame();
  const j = Math.floor(frame / 2) % 7;
  return (
    <>
      <AbsoluteFill style={{ pointerEvents: "none", backgroundImage: NOISE, backgroundPosition: `${j * 37}px ${j * 53}px`, opacity: amount, mixBlendMode: "overlay", zIndex: 50 }} />
      <AbsoluteFill style={{ pointerEvents: "none", background: `radial-gradient(ellipse at 50% 45%, transparent 58%, rgba(20,10,4,${edge}) 100%)`, zIndex: 50 }} />
    </>
  );
}

/** How hard the last of `hits` is still ringing at `frame`: 1 on the hit, falling fast. */
export function ringing(frame: number, hits: number[], decay = 3.4) {
  const last = hits.filter((h) => h <= frame).at(-1);
  if (last === undefined) return { last: -1, k: 0 };
  return { last, k: Math.exp(-(frame - last) / decay) };
}

/** A jolt on every hit, so a stamp lands with weight. Wrap a scene's content in it. */
export function Shake({ children, hits = [], power = 8 }: { children: ReactNode; hits?: number[]; power?: number }) {
  const frame = useCurrentFrame();
  const { last, k } = ringing(frame, hits);
  const a = random(`hit ${last}`) * Math.PI * 2;
  return <AbsoluteFill style={{ transform: `translate(${power * k * Math.cos(a)}px, ${power * k * Math.sin(a)}px) scale(${1 + 0.01 * k})` }}>{children}</AbsoluteFill>;
}

/** A full-frame flash at `at`, gone in `dur` frames. */
export function Flash({ at, dur = 8, color = ink.gold, peak = 0.5 }: { at: number; dur?: number; color?: string; peak?: number }) {
  const frame = useCurrentFrame();
  const o = interpolate(frame, [at - 1, at, at + dur], [0, peak, 0], clamp);
  if (o <= 0) return null;
  return <AbsoluteFill style={{ background: color, opacity: o, pointerEvents: "none", zIndex: 45, mixBlendMode: "screen" }} />;
}

/** Comes down hard, like a rubber stamp: large and fast, a small bounce, an ink echo. */
export function Slam({ at, from = 1.6, rotate = -6, children, style }: { at: number; from?: number; rotate?: number; children: ReactNode; style?: CSSProperties }) {
  const frame = useCurrentFrame();
  const t = frame - at;
  if (t < 0) return <span style={{ display: "inline-block", opacity: 0, ...style }}>{children}</span>;
  const drop = interpolate(t, [0, 3], [from, 1], { ...clamp, easing: Easing.in(Easing.quad) });
  const bounce = interpolate(t, [3, 5, 10], [1, 0.97, 1], clamp);
  const thrown = interpolate(t, [3, 12], [1, 1.14], { ...clamp, easing: Easing.out(Easing.quad) });
  const echo = interpolate(t, [3, 12], [0.35, 0], clamp);
  return (
    <span style={{ position: "relative", display: "inline-block", transform: `rotate(${rotate}deg) scale(${t < 3 ? drop : bounce})`, opacity: t < 3 ? 0.4 + t * 0.2 : 1, ...style }}>
      {t >= 3 && t < 12 && <span style={{ position: "absolute", inset: 0, opacity: echo, transform: `scale(${thrown})` }}>{children}</span>}
      {children}
    </span>
  );
}

/** A number on rolling drums: each digit rolls into place, last digit first. */
export function Drums({ at, value, dur = 22, style }: { at: number; value: string; dur?: number; style?: CSSProperties }) {
  const frame = useCurrentFrame();
  const chars = [...value];
  const digits = chars.filter((c) => /\d/.test(c)).length;
  let d = 0;
  return (
    <span style={{ display: "inline-flex", fontVariantNumeric: "tabular-nums", ...style }}>
      {chars.map((c, i) => {
        if (!/\d/.test(c)) return <span key={i}>{c}</span>;
        const k = d++;
        const settle = at + dur * ((digits - k) / digits);
        const target = Number(c);
        const left = Math.max(0, settle - frame) / 2.2;
        const pos = frame < at ? 0 : target + left;
        const off = (pos % 1) * 100;
        const top = Math.floor(pos) % 10;
        return (
          <span key={i} style={{ position: "relative", display: "inline-block", overflow: "hidden", height: "1.05em", lineHeight: "1.05em" }}>
            <span style={{ visibility: "hidden" }}>0</span>
            <span style={{ position: "absolute", left: 0, right: 0, top: `${-off}%`, textAlign: "center" }}>
              <span style={{ display: "block" }}>{top}</span>
              <span style={{ display: "block" }}>{(top + 1) % 10}</span>
            </span>
          </span>
        );
      })}
    </span>
  );
}

/** A small uppercase mono label: the page's eyebrow voice. */
export function Label({ children, color = ink.tamra, size = 18, style }: { children: ReactNode; color?: string; size?: number; style?: CSSProperties }) {
  return <div style={{ fontFamily: fonts.mono, fontWeight: 500, fontSize: size, letterSpacing: size * 0.14, textTransform: "uppercase", color, whiteSpace: "nowrap", ...style }}>{children}</div>;
}

/** The scene frames whose sounds play; the trailer cuts a scene down to a few seconds of it. */
export const SfxWindow = createContext<[number, number]>([0, Infinity]);

/** A sound effect at frame `at` of the current sequence. */
export function Sfx({ at, src, volume = 1 }: { at: number; src: string; volume?: number }) {
  const [from, to] = useContext(SfxWindow);
  if (at < 0 || at < from || at > to) return null;
  return (
    <Sequence from={Math.round(at)} durationInFrames={240} name={`sfx ${src}`} layout="none">
      <Audio src={staticFile(`sfx/${src}.wav`)} volume={volume} />
    </Sequence>
  );
}

/** Letters cut into metal one after another, each with a bright burr that cools. */
export function Engrave({ at, text, per = 1.4, style }: { at: number; text: string; per?: number; style?: CSSProperties }) {
  const frame = useCurrentFrame();
  return (
    <span style={style}>
      {[...text].map((ch, i) => {
        const t = frame - (at + i * per);
        const o = interpolate(t, [0, 3], [0, 1], clamp);
        const hot = interpolate(t, [0, 10], [1, 0], clamp);
        return (
          <span key={i} style={{ opacity: o, textShadow: hot > 0 ? `0 0 ${14 * hot}px rgba(255,214,150,${0.9 * hot})` : undefined, filter: hot > 0.05 ? `brightness(${1 + 0.6 * hot})` : undefined }}>
            {ch}
          </span>
        );
      })}
    </span>
  );
}
