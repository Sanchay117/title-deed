import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { cue, type SceneProps } from "../plan.ts";
import { fonts, ink } from "../theme.ts";
import { clamp, Drums, easeInOut, easeOut, Engrave, Label, ramp, rise, Sfx, Shake, Slam } from "../ui/kit.tsx";
import { Engraving, Night, Seal } from "../ui/parts.tsx";

const CELL = 8;

/** A signature drawn as bytes: one small square per byte, filling row by row. */
function Bytes({ count, cols, p, color }: { count: number; cols: number; p: number; color: string }) {
  const rows = Math.ceil(count / cols);
  const shown = Math.round(count * p);
  const full = Math.floor(shown / cols);
  const rest = shown % cols;
  const dots = `radial-gradient(circle, ${color} 2.3px, transparent 2.8px)`;
  return (
    <div style={{ position: "relative", width: cols * CELL, height: rows * CELL }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: cols * CELL, height: full * CELL, backgroundImage: dots, backgroundSize: `${CELL}px ${CELL}px` }} />
      <div style={{ position: "absolute", left: 0, top: full * CELL, width: rest * CELL, height: CELL, backgroundImage: dots, backgroundSize: `${CELL}px ${CELL}px` }} />
      <div style={{ position: "absolute", inset: 0, border: "1px solid rgba(226,192,138,.18)" }} />
    </div>
  );
}

function Key({ split, crack }: { split: number; crack: number }) {
  const cracks = ["M300 120 L330 160 L310 200 L350 250", "M520 150 L500 190 L540 220 L520 260", "M700 140 L720 180 L690 210", "M180 70 L220 110 L200 150"];
  return (
    <svg width={900} height={300} viewBox="0 0 900 300" style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id="keyg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d9a074" />
          <stop offset=".5" stopColor={ink.tamra} />
          <stop offset="1" stopColor={ink.tamraDeep} />
        </linearGradient>
        <clipPath id="left"><rect x="-50" y="-50" width="500" height="400" /></clipPath>
        <clipPath id="right"><rect x="450" y="-50" width="600" height="400" /></clipPath>
      </defs>
      {(["left", "right"] as const).map((side) => (
        <g key={side} clipPath={`url(#${side})`} transform={`translate(${side === "left" ? -30 * split : 30 * split} ${side === "left" ? 10 * split : -14 * split}) rotate(${side === "left" ? -4 * split : 5 * split} 450 150)`}>
          <circle cx={150} cy={150} r={120} fill="url(#keyg)" />
          <circle cx={150} cy={150} r={56} fill={ink.night} />
          <rect x={250} y={122} width={600} height={56} rx={10} fill="url(#keyg)" />
          <path d="M700 178 h40 v60 h-40 z M780 178 h40 v80 h-40 z" fill="url(#keyg)" />
          <text x={430} y={160} fontFamily={fonts.mono} fontSize={26} fill={ink.lacInk} letterSpacing={4}>secp256k1</text>
        </g>
      ))}
      {cracks.map((d, i) => (
        <path key={i} d={d} fill="none" stroke={ink.patinaPale} strokeWidth={4} pathLength={1} strokeDasharray="1" strokeDashoffset={1 - interpolate(crack, [i * 0.18, i * 0.18 + 0.4], [0, 1], clamp)} style={{ filter: `drop-shadow(0 0 8px ${ink.patinaPale})` }} />
      ))}
    </svg>
  );
}

/** "Land outlives its owners. It outlives their keys, too. Experts put the chance of a quantum computer
 *  breaking today's signatures at 28 to 49% within ten years. So every change of my title needs a
 *  post-quantum signature, checked inside the contract." */
export function Keys({ shot }: SceneProps) {
  const frame = useCurrentFrame();
  const keysW = cue(shot, "keys");
  const experts = cue(shot, "Experts");
  const breaking = cue(shot, "breaking");
  const n28 = cue(shot, "28");
  const years = cue(shot, "years");
  const so = cue(shot, "So");
  const post = cue(shot, "post");
  const checked = cue(shot, "checked");
  const inside = cue(shot, "inside");
  const a = interpolate(frame, [experts - 8, experts + 4], [1, 0], clamp);
  const b = interpolate(frame, [experts - 8, experts + 4, so - 6, so + 6], [0, 1, 1, 0], clamp);
  const c = interpolate(frame, [so - 6, so + 6], [0, 1], clamp);
  const crack = interpolate(frame, [breaking - 4, breaking + 30], [0, 1], clamp);
  const split = interpolate(frame, [years - 6, years + 14], [0, 1], { ...clamp, easing: easeInOut });
  const big = interpolate(frame, [post, post + 40], [0, 1], { ...clamp, easing: easeOut });
  const small = ramp(frame, so + 4, 6);
  return (
    <AbsoluteFill>
      {a > 0 && (
        <AbsoluteFill style={{ opacity: a }}>
          <Engraving src="foot-2400.webp" frames={experts} from={[70, 60, 1.04]} to={[76, 64, 1.14]} shade={0.3} />
          <AbsoluteFill style={{ background: "linear-gradient(90deg, rgba(20,13,9,.85) 0%, rgba(20,13,9,.5) 40%, transparent 65%)" }} />
          <div style={{ position: "absolute", left: 110, top: 300, fontFamily: fonts.display, fontSize: 92, lineHeight: 1.08, color: ink.onKansa, width: 880 }}>
            <Engrave at={6} text="Land outlives" per={1.2} />
            <br />
            <Engrave at={14} text="its owners." per={1.2} />
            <div style={{ marginTop: 26, fontSize: 64, color: ink.gold }}>
              <Engrave at={keysW - 10} text="And their keys." per={1.3} />
            </div>
          </div>
        </AbsoluteFill>
      )}
      {b > 0 && (
        <AbsoluteFill style={{ opacity: b }}>
          <Night glow="30% 50%" />
          <Shake hits={[years]} power={6}>
            <div style={{ position: "absolute", left: 90, top: 380, transform: "scale(.92)", transformOrigin: "0 50%" }}>
              <Key split={split} crack={crack} />
              <Label color={ink.dimOnKansa} size={18} style={{ marginTop: 26, marginLeft: 20 }}>the classical key behind most wallets today</Label>
            </div>
            <div style={{ position: "absolute", left: 1080, top: 260 }}>
              <Label color={ink.gold} size={19} style={rise(frame, experts)}>A quantum computer that breaks it</Label>
              <div style={{ fontFamily: fonts.display, fontSize: 190, lineHeight: 1.05, color: ink.onKansa, marginTop: 6, opacity: ramp(frame, n28 - 8, 8) }}>
                <Drums at={n28 - 6} value="28" dur={14} />
                <span style={{ color: ink.dimOnKansa }}>–</span>
                <Drums at={n28 + 6} value="49" dur={14} />
                <span style={{ fontSize: 120 }}>%</span>
              </div>
              <div style={{ ...rise(frame, years - 6), fontFamily: fonts.text, fontWeight: 600, fontSize: 46, color: ink.gold }}>chance within ten years</div>
              <div style={{ ...rise(frame, years + 4), marginTop: 26, fontFamily: fonts.mono, fontSize: 19, color: ink.dimOnKansa }}>Global Risk Institute · Quantum Threat Timeline 2025</div>
            </div>
          </Shake>
        </AbsoluteFill>
      )}
      {c > 0 && (
        <AbsoluteFill style={{ opacity: c }}>
          <Night glow="65% 50%" />
          <Shake hits={[checked]} power={8}>
            <div style={{ position: "absolute", left: 120, top: 96 }}>
              <Label color={ink.gold} size={19}>Every change of title needs one</Label>
              <div style={{ marginTop: 10, fontFamily: fonts.display, fontSize: 60, color: ink.onKansa }}>A post-quantum signature</div>
            </div>
            <div style={{ position: "absolute", left: 160, top: 470, opacity: small }}>
              <Bytes count={65} cols={9} p={1} color={ink.dimOnKansa} />
              <div style={{ marginTop: 20, fontFamily: fonts.text, fontWeight: 600, fontSize: 30, color: ink.dimOnKansa }}>classical</div>
              <div style={{ fontFamily: fonts.mono, fontSize: 20, color: ink.dimOnKansa }}>secp256k1 · 65 bytes</div>
            </div>
            <div style={{ position: "absolute", left: 560, top: 230 }}>
              <Bytes count={4627} cols={80} p={big} color={ink.gold} />
              <div style={{ marginTop: 20, fontFamily: fonts.text, fontWeight: 600, fontSize: 30, color: ink.gold, opacity: ramp(frame, post, 12) }}>post-quantum</div>
              <div style={{ fontFamily: fonts.mono, fontSize: 20, color: ink.onKansa, opacity: ramp(frame, post, 12) }}>
                ML-DSA-87 · <Drums at={post} value="4,627" dur={30} /> bytes
              </div>
            </div>
            <div style={{ position: "absolute", left: 1460, top: 330 }}>
              <Slam at={checked} rotate={-8} from={2.2}>
                <Seal size={250} seed="keys" />
              </Slam>
            </div>
            <div style={{ position: "absolute", left: 1330, top: 640, width: 500, textAlign: "center", ...rise(frame, inside) }}>
              <div style={{ fontFamily: fonts.text, fontWeight: 600, fontSize: 30, color: ink.onKansa, lineHeight: 1.2 }}>checked inside the contract</div>
              <div style={{ marginTop: 6, fontFamily: fonts.mono, fontSize: 20, color: ink.gold }}>QoreChain's pqcVerify precompile</div>
            </div>
          </Shake>
        </AbsoluteFill>
      )}
      <Sfx at={4} src="wind" volume={0.45} />
      <Sfx at={experts - 6} src="whoosh" volume={0.3} />
      <Sfx at={breaking - 4} src="crack" volume={0.6} />
      <Sfx at={years - 6} src="low" volume={0.5} />
      <Sfx at={so - 6} src="whoosh" volume={0.3} />
      <Sfx at={post} src="bytes" volume={0.4} />
      <Sfx at={checked} src="seal" volume={0.9} />
    </AbsoluteFill>
  );
}
