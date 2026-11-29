import type { ReactNode } from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { cue, type SceneProps } from "../plan.ts";
import { fonts, ink } from "../theme.ts";
import { clamp, easeIn, easeInOut, easeOut, Label, ramp, Sfx, Shake, Slam } from "../ui/kit.tsx";
import { Engraving, Glyph, Seal } from "../ui/parts.tsx";

// One wide ring, seen a little from above; the plates hang on its far side like keys on a keyring.
const PX = 960;
const PY = 790;
const RX = 600;
const RY = 95;
const W = 340;
const H = 360;
/** Height of the hole's centre above a plate's bottom edge. */
const HOLE = 34;
/** Where a plate's hole sits on the far side of the ring, `dx` from its centre. */
const onRing = (dx: number) => ({ x: PX + dx, y: PY - RY * Math.sqrt(1 - (dx / RX) ** 2) });
const SLOTS = { title: onRing(-415), payment: onRing(0), receipt: onRing(415) };

/** A copper plate on the ring: heading, one line, and which lane it lives on. */
function Plate({ head, line, lane, laneAt, glow, crack = 0 }: { head: string; line: string; lane: string; laneAt: number; glow: number; crack?: number }) {
  const frame = useCurrentFrame();
  const chip = ramp(frame, laneAt, 12);
  const native = lane.startsWith("Native");
  return (
    <div style={{ position: "absolute", left: -W / 2, top: -(H - HOLE), width: W, height: H, borderRadius: 16, background: "linear-gradient(160deg, #d58a5c 0%, #b0582f 38%, #8a4022 100%)", boxShadow: `0 24px 50px rgba(0,0,0,.5), inset 0 0 0 3px rgba(255,214,170,.25), inset 0 -40px 60px rgba(58,16,18,.25)${glow > 0 ? `, 0 0 ${70 * glow}px rgba(226,192,138,${0.9 * glow})` : ""}`, padding: "28px 28px", overflow: "hidden" }}>
      <div style={{ fontFamily: fonts.mono, fontSize: 16, letterSpacing: 3, color: "rgba(58,16,18,.7)", textTransform: "uppercase" }}>Title Deed</div>
      <div style={{ marginTop: 4, fontFamily: fonts.display, fontSize: 52, lineHeight: 1.05, color: "#3a1a10", textShadow: "0 1px 0 rgba(255,214,170,.45)" }}>{head}</div>
      <div style={{ marginTop: 10, fontFamily: fonts.text, fontWeight: 600, fontSize: 28, lineHeight: 1.2, color: "#2b1208", textShadow: "0 1px 0 rgba(255,214,170,.35)" }}>{line}</div>
      {[0, 1, 2].map((k) => (
        <div key={k} style={{ marginTop: k ? 10 : 20, height: 4, width: `${[86, 70, 78][k]}%`, borderRadius: 2, background: "rgba(58,16,18,.22)", boxShadow: "0 1px 0 rgba(255,214,170,.3)" }} />
      ))}
      <div style={{ position: "absolute", left: 28, bottom: 76, padding: "6px 14px", borderRadius: 999, background: native ? ink.patinaNight : ink.night, color: native ? ink.patinaPale : ink.gold, fontFamily: fonts.mono, fontSize: 18, letterSpacing: 2, textTransform: "uppercase", opacity: chip, transform: `scale(${0.7 + 0.3 * chip})`, transformOrigin: "left center" }}>{lane}</div>
      {/* the hole the ring runs through */}
      <div style={{ position: "absolute", left: W / 2 - 18, bottom: HOLE - 18, width: 36, height: 36, borderRadius: 18, background: "rgba(26,18,11,.85)", boxShadow: "inset 0 3px 6px rgba(0,0,0,.6), 0 1px 0 rgba(255,214,170,.35)" }} />
      {crack > 0 && (
        <svg style={{ position: "absolute", inset: 0, width: W, height: H }}>
          <path d="M200 0 L182 70 L214 120 L168 190 L196 250 L162 360" fill="none" stroke={ink.lacInk} strokeWidth={6} pathLength={1} strokeDasharray="1" strokeDashoffset={1 - crack} />
        </svg>
      )}
    </div>
  );
}

/** "Title Deed keeps the ring, and changes the seal. My title sits on QoreChain's EVM lane, my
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
  const one = cue(shot, "One");
  const moves = cue(shot, "title", 2);
  const pays = cue(shot, "pays");
  const writes = cue(shot, "writes");
  const nothing = cue(shot, "nothing");
  const ring = interpolate(frame, [2, 26], [0, 1], { ...clamp, easing: easeInOut });
  const oldSeal = interpolate(frame, [changes - 2, changes + 14], [0, 1], { ...clamp, easing: easeIn });
  const drop = (at: number) => interpolate(frame, [at - 4, at + 14], [0, 1], { ...clamp, easing: easeOut });
  const pl = drop(title);
  const pr = drop(receipt);
  const pc = drop(one);
  const box = ramp(frame, one + 10, 18);
  const pulse = (at: number) => interpolate(frame, [at - 2, at + 4, at + 22], [0, 1, 0.25], clamp);
  const undo = interpolate(frame, [nothing + 6, nothing + 24], [0, 1], { ...clamp, easing: easeInOut });
  const crack = interpolate(frame, [nothing - 2, nothing + 6], [0, 1], clamp);
  const bridge = ramp(frame, native + 4, 16);
  const plate = (slot: { x: number; y: number }, rot: number, p: number, children: ReactNode) => (
    <div style={{ position: "absolute", left: slot.x, top: slot.y, transformOrigin: "0 0", transform: `translateY(${-460 * (1 - p) - 80 * undo}px) rotate(${rot * (1 + 0.6 * undo)}deg)`, opacity: Math.min(1, p * 1.5) * (1 - 0.6 * undo) }}>{children}</div>
  );
  const arc = (sweep: 0 | 1, color: string, width: number, dy = 0) => (
    <path d={`M${PX - RX} ${PY + dy} A${RX} ${RY} 0 0 ${sweep} ${PX + RX} ${PY + dy}`} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - ring} />
  );
  return (
    <AbsoluteFill>
      <Engraving src="aqueduct-2400.webp" frames={shot.frames} from={[50, 40, 1.06]} to={[50, 46, 1.14]} shade={0.8} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 55% 60% at 50% 62%, rgba(176,88,47,.2), transparent 70%)" }} />
      <Shake hits={[seal + 2, nothing - 2]}>
        <div style={{ position: "absolute", left: 96, top: 84, opacity: ramp(frame, 0, 18) }}>
          <Label color={ink.gold} size={19}>One ring, one seal</Label>
          <div style={{ marginTop: 10, fontFamily: fonts.display, fontSize: 54, color: ink.onKansa, lineHeight: 1.05, width: 640 }}>
            Keep the ring.
            <br />
            <span style={{ color: ink.gold, opacity: ramp(frame, changes, 14) }}>Change the seal.</span>
          </div>
        </div>
        <svg style={{ position: "absolute", inset: 0, width: 1920, height: 1080, overflow: "visible" }}>
          {arc(1, "#5e412a", 22)}
          {arc(1, "rgba(255,214,170,.22)", 5, -6)}
        </svg>
        {plate(SLOTS.title, -7, pl, <Plate head="Title" line="plot 1 → buyer A" lane="EVM lane" laneAt={evm} glow={pulse(moves)} />)}
        {plate(SLOTS.payment, 0, pc, <Plate head="Payment" line="1 QOR → the seller" lane="EVM lane" laneAt={one + 6} glow={pulse(pays)} crack={crack} />)}
        {plate(SLOTS.receipt, 7, pr, <Plate head="Receipt" line="#76 in qday-receipts" lane="Native lane" laneAt={native} glow={pulse(writes)} />)}
        <svg style={{ position: "absolute", inset: 0, width: 1920, height: 1080, overflow: "visible" }}>
          {arc(0, "#7a5536", 22)}
          {arc(0, "rgba(255,214,170,.35)", 5, -5)}
          {/* the cross-VM bridge: the title's lane calls across to the receipt's */}
          <path d="M600 372 C 760 262, 1160 262, 1320 372" fill="none" stroke={ink.patinaPale} strokeWidth={4} strokeDasharray="10 10" strokeDashoffset={-frame * 1.5} opacity={bridge} />
          <path d="M1302 352 L1322 376 L1294 380" fill="none" stroke={ink.patinaPale} strokeWidth={4} opacity={ramp(frame, native + 14, 10)} />
        </svg>
        <Label color={ink.patinaPale} size={18} style={{ position: "absolute", left: 960 - 160, width: 320, textAlign: "center", top: 244, opacity: bridge * (1 - undo) }}>cross-VM bridge</Label>
        {/* one transaction round all three */}
        <div style={{ position: "absolute", left: 330, top: 252, width: 1260, height: 724, borderRadius: 30, border: `3px solid ${ink.gold}`, opacity: box * (1 - undo), transform: `scale(${1.03 - 0.03 * box})` }} />
        <div style={{ position: "absolute", left: 330, width: 1260, top: 220, display: "flex", justifyContent: "center", opacity: box * (1 - undo) }}>
          <span style={{ padding: "2px 22px", background: "#1d140d", fontFamily: fonts.display, fontSize: 40, color: ink.gold }}>one transaction</span>
        </div>
        <div style={{ position: "absolute", left: 0, right: 0, top: 150, textAlign: "center", opacity: undo, transform: `translateY(${(1 - undo) * 16}px)` }}>
          <div style={{ fontFamily: fonts.display, fontSize: 66, color: "#e7898a", lineHeight: 1 }}>Or nothing.</div>
          <div style={{ marginTop: 6, fontFamily: fonts.text, fontWeight: 500, fontSize: 28, color: ink.onKansa }}>If one part fails, the whole transaction is undone.</div>
        </div>
        {/* the old bronze seal falls away; the lac seal of ML-DSA-87 comes down in its place */}
        <div style={{ position: "absolute", left: PX - 75, top: PY + RY - 75 + 260 * oldSeal, opacity: 1 - oldSeal, transform: `rotate(${40 * oldSeal}deg)` }}>
          <div style={{ width: 150, height: 150, borderRadius: 75, background: "radial-gradient(circle at 35% 30%, #8a6a4a, #4a3628 60%, #2b1e17)", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 12px 24px rgba(0,0,0,.5)" }}>
            <Glyph size={90} ring="#c9a37a" plate="#c9a37a" gap="#4a3628" />
          </div>
        </div>
        <div style={{ position: "absolute", left: PX - 95, top: PY + RY - 95 }}>
          <Slam at={seal} rotate={0} from={2.2}>
            <Seal size={190} seed="ring" />
          </Slam>
        </div>
      </Shake>
      <Sfx at={2} src="ring" volume={0.45} />
      <Sfx at={changes - 2} src="drop" volume={0.5} />
      <Sfx at={seal} src="seal" volume={0.9} />
      <Sfx at={title - 4} src="plate" volume={0.6} />
      <Sfx at={receipt - 4} src="plate" volume={0.6} />
      <Sfx at={one - 4} src="plate" volume={0.6} />
      <Sfx at={moves - 2} src="tick" volume={0.5} />
      <Sfx at={pays - 2} src="coin" volume={0.45} />
      <Sfx at={writes - 2} src="tick" volume={0.5} />
      <Sfx at={nothing - 2} src="crack" volume={0.7} />
    </AbsoluteFill>
  );
}
