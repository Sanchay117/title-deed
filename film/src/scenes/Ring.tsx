import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { cue, type SceneProps } from "../plan.ts";
import { fonts, ink } from "../theme.ts";
import { clamp, easeIn, easeInOut, easeOut, Label, ramp, Sfx, Shake, Slam } from "../ui/kit.tsx";
import { Engraving, Seal } from "../ui/parts.tsx";
import { WaxSeal } from "./Plates.tsx";

// Three wax tablets hang on one cord, threaded through a hole in the top of each, like tags on a
// line. The cord's two ends come down to one knot, and the seal sits on the knot.
const W = 340;
const H = 380;
/** The hole's centre, down from a tablet's top edge. */
const HOLE = 32;
const SLOTS = [
  { x: 545, rot: -7 },
  { x: 960, rot: 0 },
  { x: 1375, rot: 7 },
];
const HOLE_Y = 430;
const KNOT = { x: 960, y: 872 };

type Pt = { x: number; y: number };

/** The cord: up from the knot round the left, through the three holes, and back down to the knot. */
function cordPath([a, b, c]: Pt[]) {
  const mid = (p: Pt, q: Pt) => `${(p.x + q.x) / 2} ${(p.y + q.y) / 2 + 46}`;
  return [
    `M${KNOT.x - 40} ${KNOT.y}`,
    `C ${a.x - 140} ${KNOT.y + 6}, ${a.x - 330} ${a.y + 96}, ${a.x - 196} ${a.y + 10}`,
    `Q ${a.x - 96} ${a.y - 4}, ${a.x} ${a.y}`,
    `Q ${mid(a, b)}, ${b.x} ${b.y}`,
    `Q ${mid(b, c)}, ${c.x} ${c.y}`,
    `Q ${c.x + 96} ${c.y - 4}, ${c.x + 196} ${c.y + 10}`,
    `C ${c.x + 330} ${c.y + 96}, ${c.x + 140} ${KNOT.y + 6}, ${KNOT.x + 40} ${KNOT.y}`,
    "Z",
  ].join(" ");
}

function Cord({ d, draw = 1, twist = 1 }: { d: string; draw?: number; twist?: number }) {
  return (
    <>
      <path d={d} fill="none" stroke="rgba(26,18,11,.45)" strokeWidth={13} strokeLinejoin="round" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - draw} transform="translate(0 4)" />
      <path d={d} fill="none" stroke="#e3d2a8" strokeWidth={10} strokeLinejoin="round" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - draw} />
      <path d={d} fill="none" stroke="#9c8460" strokeWidth={10} strokeDasharray="3 9" opacity={0.75 * twist} />
    </>
  );
}

/** A wax tablet in a wooden frame: heading, one line, and which lane it lives on. */
function Tablet({ head, line, lane, laneAt, glow, crack = 0 }: { head: string; line: string; lane: string; laneAt: number; glow: number; crack?: number }) {
  const frame = useCurrentFrame();
  const chip = ramp(frame, laneAt, 12);
  const native = lane.startsWith("Native");
  return (
    <div style={{ position: "absolute", left: -W / 2, top: -HOLE, width: W, height: H, borderRadius: 14, background: "linear-gradient(170deg, #a7744a 0%, #7d4f2c 46%, #5a3720 100%)", boxShadow: `0 24px 50px rgba(0,0,0,.5), inset 0 0 0 2px rgba(255,214,170,.2)${glow > 0 ? `, 0 0 ${70 * glow}px rgba(226,192,138,${0.9 * glow})` : ""}`, overflow: "hidden" }}>
      <div style={{ position: "absolute", inset: 0, backgroundImage: "repeating-linear-gradient(178deg, rgba(0,0,0,.06) 0 2px, transparent 2px 11px)" }} />
      {/* the hole the cord runs through */}
      <div style={{ position: "absolute", left: W / 2 - 14, top: HOLE - 14, width: 28, height: 28, borderRadius: 14, background: "#120c07", boxShadow: "inset 0 3px 5px rgba(0,0,0,.8), 0 1px 0 rgba(255,214,170,.35)" }} />
      <div style={{ position: "absolute", left: 18, right: 18, top: 66, bottom: 18, borderRadius: 9, background: "linear-gradient(160deg, #3a2a1e, #22170f)", boxShadow: "inset 0 4px 10px rgba(0,0,0,.6), inset 0 -1px 0 rgba(255,214,170,.12)", padding: "20px 22px" }}>
        <div style={{ fontFamily: fonts.mono, fontSize: 15, letterSpacing: 3, color: "rgba(226,192,138,.75)", textTransform: "uppercase" }}>Title Deed</div>
        <div style={{ marginTop: 4, fontFamily: fonts.display, fontSize: 50, lineHeight: 1.05, color: ink.onKansa, textShadow: "0 -1px 0 rgba(0,0,0,.6), 0 1px 0 rgba(255,230,200,.12)" }}>{head}</div>
        <div style={{ marginTop: 8, fontFamily: fonts.text, fontWeight: 600, fontSize: 26, lineHeight: 1.2, color: ink.gold }}>{line}</div>
        {[0, 1].map((k) => (
          <div key={k} style={{ marginTop: k ? 10 : 18, height: 3, width: `${[80, 62][k]}%`, borderRadius: 2, background: "rgba(239,227,207,.18)" }} />
        ))}
        <div style={{ position: "absolute", left: 22, bottom: 20, padding: "6px 14px", borderRadius: 999, background: native ? ink.patinaNight : "#120c07", border: `1px solid ${native ? "rgba(185,211,198,.35)" : "rgba(226,192,138,.35)"}`, color: native ? ink.patinaPale : ink.gold, fontFamily: fonts.mono, fontSize: 17, letterSpacing: 2, textTransform: "uppercase", opacity: chip, transform: `scale(${0.7 + 0.3 * chip})`, transformOrigin: "left center" }}>{lane}</div>
      </div>
      {crack > 0 && (
        <svg style={{ position: "absolute", inset: 0, width: W, height: H }}>
          <path d="M200 0 L182 70 L214 120 L168 190 L196 250 L162 380" fill="none" stroke="#120c07" strokeWidth={6} pathLength={1} strokeDasharray="1" strokeDashoffset={1 - crack} />
        </svg>
      )}
    </div>
  );
}

/** "Title Deed keeps the one act, and changes the seal. My title sits on QoreChain's EVM lane, my
 *  receipt on its Native lane. One transaction moves the title, pays the seller, and writes the
 *  receipt. Or nothing moves at all." */
export function Ring({ shot }: SceneProps) {
  const frame = useCurrentFrame();
  const changes = cue(shot, "changes");
  const seal = cue(shot, "seal");
  // "Title Deed" is the first "title"; "my title sits" the second, "moves the title" the third.
  const title = cue(shot, "title", 1);
  const evm = cue(shot, "EVM");
  const receipt = cue(shot, "receipt");
  const native = cue(shot, "Native");
  // "the one act" is the first "one"; "One transaction" the second.
  const one = cue(shot, "One", 1);
  const moves = cue(shot, "title", 2);
  const pays = cue(shot, "pays");
  const writes = cue(shot, "writes");
  const nothing = cue(shot, "nothing");
  const draw = interpolate(frame, [2, 30], [0, 1], { ...clamp, easing: easeInOut });
  const twist = ramp(frame, 26, 10);
  const hang = (at: number) => interpolate(frame, [at - 4, at + 12], [0, 1], { ...clamp, easing: easeOut });
  const shown = [hang(title), hang(one), hang(receipt)];
  const box = ramp(frame, one + 10, 18);
  const pulse = (at: number) => interpolate(frame, [at - 2, at + 4, at + 22], [0, 1, 0.25], clamp);
  const undo = interpolate(frame, [nothing + 6, nothing + 24], [0, 1], { ...clamp, easing: easeInOut });
  const crack = interpolate(frame, [nothing - 2, nothing + 6], [0, 1], clamp);
  const bridge = ramp(frame, native + 4, 16);

  // Each tablet swings in from its hole, so the hole stays on the cord.
  // Until a tablet hangs there, its hole sits low enough on the cord's curve that the cord runs smooth.
  const holes = SLOTS.map((s, i) => ({ x: s.x, y: HOLE_Y + (i === 1 ? 92 : 24) * (1 - shown[i]) - 70 * undo }));
  const rots = SLOTS.map((s, i) => s.rot * (1 + 0.6 * undo) + 14 * (1 - shown[i]) * (i === 2 ? -1 : 1));
  const d = cordPath(holes);
  const tablets = [
    <Tablet key="t" head="Title" line="plot 1 → buyer A" lane="EVM lane" laneAt={evm} glow={pulse(moves)} />,
    <Tablet key="p" head="Payment" line="1 QOR → the seller" lane="EVM lane" laneAt={one + 6} glow={pulse(pays)} crack={crack} />,
    <Tablet key="r" head="Receipt" line="#76 in qday-receipts" lane="Native lane" laneAt={native} glow={pulse(writes)} />,
  ];
  const fade = (i: number) => Math.min(1, shown[i] * 1.5) * (1 - 0.6 * undo);

  return (
    <AbsoluteFill>
      <Engraving src="aqueduct-2400.webp" frames={shot.frames} from={[50, 40, 1.06]} to={[50, 46, 1.14]} shade={0.8} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 55% 60% at 50% 62%, rgba(176,88,47,.2), transparent 70%)" }} />
      <Shake hits={[seal + 2, nothing - 2]}>
        <div style={{ position: "absolute", left: 96, top: 84, opacity: ramp(frame, 0, 18) }}>
          <Label color={ink.gold} size={19}>One act, one seal</Label>
          <div style={{ marginTop: 10, fontFamily: fonts.display, fontSize: 54, color: ink.onKansa, lineHeight: 1.05, width: 640 }}>
            Keep the one act.
            <br />
            <span style={{ color: ink.gold, opacity: ramp(frame, changes, 14) }}>Change the seal.</span>
          </div>
        </div>
        {/* the cord, behind the tablets */}
        <svg style={{ position: "absolute", inset: 0, width: 1920, height: 1080, overflow: "visible", opacity: 1 - 0.6 * undo }}>
          <Cord d={d} draw={draw} twist={twist} />
        </svg>
        {SLOTS.map((s, i) => (
          <div key={s.x} style={{ position: "absolute", left: holes[i].x, top: holes[i].y, transformOrigin: "0 0", transform: `rotate(${rots[i]}deg)`, opacity: fade(i) }}>
            {tablets[i]}
          </div>
        ))}
        {/* the cord again, in front of each tablet from its left edge into its hole: threaded */}
        <svg style={{ position: "absolute", inset: 0, width: 1920, height: 1080, overflow: "visible" }}>
          <defs>
            {SLOTS.map((s, i) => (
              <clipPath key={s.x} id={`front-${i}`} clipPathUnits="userSpaceOnUse">
                <rect x={-W / 2 - 6} y={-HOLE - 6} width={W / 2 + 6} height={H + 12} transform={`translate(${holes[i].x} ${holes[i].y}) rotate(${rots[i]})`} />
              </clipPath>
            ))}
          </defs>
          {SLOTS.map((s, i) => (
            <g key={s.x} clipPath={`url(#front-${i})`} opacity={fade(i)}>
              <Cord d={d} draw={draw} twist={twist} />
            </g>
          ))}
          {/* the cross-VM bridge: the title's lane calls across to the receipt's */}
          <path d="M600 376 C 760 266, 1160 266, 1320 376" fill="none" stroke={ink.patinaPale} strokeWidth={4} strokeDasharray="10 10" strokeDashoffset={-frame * 1.5} opacity={bridge * (1 - undo)} />
          <path d="M1302 356 L1322 380 L1294 384" fill="none" stroke={ink.patinaPale} strokeWidth={4} opacity={ramp(frame, native + 14, 10) * (1 - undo)} />
        </svg>
        <Label color={ink.patinaPale} size={18} style={{ position: "absolute", left: 960 - 160, width: 320, textAlign: "center", top: 250, opacity: bridge * (1 - box) * (1 - undo) }}>cross-VM bridge</Label>
        {/* one transaction round all three */}
        <div style={{ position: "absolute", left: 270, top: 232, width: 1380, height: 770, borderRadius: 30, border: `3px solid ${ink.gold}`, opacity: box * (1 - undo), transform: `scale(${1.03 - 0.03 * box})` }} />
        <div style={{ position: "absolute", left: 270, width: 1380, top: 200, display: "flex", justifyContent: "center", opacity: box * (1 - undo) }}>
          <span style={{ padding: "2px 22px", background: "#1d140d", fontFamily: fonts.display, fontSize: 40, color: ink.gold }}>one transaction</span>
        </div>
        <div style={{ position: "absolute", left: 0, right: 0, top: 150, textAlign: "center", opacity: undo, transform: `translateY(${(1 - undo) * 16}px)` }}>
          <div style={{ fontFamily: fonts.display, fontSize: 66, color: "#e7898a", lineHeight: 1 }}>Or nothing.</div>
          <div style={{ marginTop: 6, fontFamily: fonts.text, fontWeight: 500, fontSize: 28, color: ink.onKansa }}>If one part fails, the whole transaction is undone.</div>
        </div>
        {/* the witnesses' wax seals fall away; one seal of ML-DSA-87 comes down on the knot */}
        {[0, 1, 2, 3, 4].map((i) => {
          const fall = interpolate(frame, [changes - 4 + 2 * i, changes + 14 + 2 * i], [0, 1], { ...clamp, easing: easeIn });
          return (
            <div key={i} style={{ position: "absolute", left: KNOT.x + 74 * (i - 2) - 34, top: KNOT.y - 34 + 300 * fall, opacity: draw * (1 - fall), transform: `rotate(${(i - 2) * 24 * fall}deg)` }}>
              <WaxSeal n={["I", "II", "III", "IV", "V"][i]} size={68} seed={`old${i}`} />
            </div>
          );
        })}
        <div style={{ position: "absolute", left: KNOT.x - 90, top: KNOT.y - 90 }}>
          <Slam at={seal} rotate={0} from={2.2}>
            <Seal size={180} seed="ring" />
          </Slam>
        </div>
      </Shake>
      <Sfx at={2} src="cord" volume={0.5} />
      <Sfx at={changes - 2} src="drop" volume={0.5} />
      <Sfx at={seal} src="seal" volume={0.9} />
      <Sfx at={title - 4} src="wood" volume={0.6} />
      <Sfx at={receipt - 4} src="wood" volume={0.6} />
      <Sfx at={one - 4} src="wood" volume={0.6} />
      <Sfx at={moves - 2} src="tick" volume={0.5} />
      <Sfx at={pays - 2} src="coin" volume={0.45} />
      <Sfx at={writes - 2} src="tick" volume={0.5} />
      <Sfx at={nothing - 2} src="crack" volume={0.7} />
    </AbsoluteFill>
  );
}
