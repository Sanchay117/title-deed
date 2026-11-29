import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import { cue, type SceneProps } from "../plan.ts";
import { fonts, ink } from "../theme.ts";
import { clamp, easeInOut, easeOut, Label, ramp, rise, Sfx, Slam } from "../ui/kit.tsx";
import { Paper, Stamp } from "../ui/parts.tsx";

// The photo is 1280 x 933, shown 1100 wide from (120, 130).
const S = 1100 / 1280;
const at = (x: number, y: number) => ({ x: 120 + x * S, y: 130 + y * S });

function Photo({ style }: { style?: React.CSSProperties }) {
  return <Img src={staticFile("img/leiden-cutout.webp")} style={{ position: "absolute", left: 120, top: 130, width: 1100, height: 933 * S, filter: "drop-shadow(0 26px 30px rgba(43,30,23,.28))", ...style }} />;
}

function Callout({ text, sub, to, y, from }: { text: string; sub?: string; to: { x: number; y: number }; y: number; from: number }) {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [from, from + 14], [0, 1], { ...clamp, easing: easeOut });
  const x0 = 1330;
  const len = Math.hypot(x0 - 20 - to.x, y - to.y);
  return (
    <>
      <svg style={{ position: "absolute", inset: 0, width: 1920, height: 1080, overflow: "visible" }}>
        <line x1={x0 - 20} y1={y} x2={x0 - 20 - (x0 - 20 - to.x) * p} y2={y + (to.y - y) * p} stroke={ink.tamraDeep} strokeWidth={3} strokeDasharray={len} />
        <circle cx={to.x} cy={to.y} r={12 * p} fill="none" stroke={ink.tamraDeep} strokeWidth={3} opacity={p} />
        <circle cx={to.x} cy={to.y} r={4 * p} fill={ink.tamraDeep} />
      </svg>
      <div style={{ position: "absolute", left: x0, top: y - 36, opacity: p, transform: `translateX(${(1 - p) * 20}px)` }}>
        <div style={{ fontFamily: fonts.display, fontSize: 52, color: ink.kansa, lineHeight: 1.05 }}>{text}</div>
        {sub && <div style={{ fontFamily: fonts.text, fontSize: 26, color: ink.dimOnPatra }}>{sub}</div>}
      </div>
    </>
  );
}

/** "A thousand years ago, the Cholas wrote land grants on copper plates, strung them on one bronze
 *  ring, and closed it with the king's seal. No plate could be swapped without breaking the seal.
 *  Forgers copied the plates anyway." The real Leiden plates, then a copy that should not exist. */
export function Plates({ shot }: SceneProps) {
  const frame = useCurrentFrame();
  const copper = cue(shot, "copper");
  const ring = cue(shot, "ring");
  const seal = cue(shot, "seal");
  const swapped = cue(shot, "swapped");
  const breaking = cue(shot, "breaking");
  const forgers = cue(shot, "Forgers");
  const copied = cue(shot, "copied");
  const split = interpolate(frame, [forgers - 6, forgers + 18], [0, 1], { ...clamp, easing: easeInOut });
  const calloutsOut = 1 - split;
  const push = interpolate(frame, [0, forgers], [1, 1.05], clamp);
  const ringTrace = interpolate(frame, [swapped - 2, swapped + 16], [0, 1], { ...clamp, easing: easeOut });
  const sealTrace = interpolate(frame, [breaking, breaking + 14], [0, 1], { ...clamp, easing: easeOut });
  const lockOut = interpolate(frame, [forgers - 8, forgers], [1, 0], clamp);
  const ringC = at(700, 520);
  const sealC = at(705, 760);
  return (
    <AbsoluteFill>
      <Paper age={0.3} />
      {/* the real charter: drifts in, then steps aside for the copy */}
      <div style={{ position: "absolute", inset: 0, transformOrigin: "40% 55%", transform: `translate(${-150 * split}px, ${70 * split}px) scale(${push * (1 - 0.3 * split)})`, ...rise(frame, 0, 22, 40) }}>
        <Photo />
        <svg style={{ position: "absolute", inset: 0, width: 1920, height: 1080, overflow: "visible", opacity: lockOut }}>
          <ellipse cx={ringC.x} cy={ringC.y} rx={350} ry={150} fill="none" stroke={ink.gold} strokeWidth={6} pathLength={1} strokeDasharray="1" strokeDashoffset={1 - ringTrace} style={{ filter: `drop-shadow(0 0 10px ${ink.gold})` }} />
          <circle cx={sealC.x} cy={sealC.y} r={140} fill="none" stroke={ink.lac} strokeWidth={6} pathLength={1} strokeDasharray="1" strokeDashoffset={1 - sealTrace} />
        </svg>
        {split > 0 && <Label color={ink.tamraDeep} size={18} style={{ position: "absolute", left: 140, top: 950, opacity: split }}>The real one · Or. 1687</Label>}
      </div>
      <div style={{ opacity: calloutsOut }}>
        <div style={{ position: "absolute", left: 1330, top: 84, ...rise(frame, 4) }}>
          <Label color={ink.tamraDeep} size={18}>About 1,000 years ago</Label>
          <div style={{ marginTop: 8, fontFamily: fonts.display, fontSize: 40, color: ink.kansa, lineHeight: 1.1, width: 520 }}>A Chola land grant</div>
          <div style={{ marginTop: 6, fontFamily: fonts.text, fontSize: 20, color: ink.dimOnPatra, width: 520 }}>Leiden University Libraries, Or. 1687 · CC BY 4.0</div>
        </div>
        <Callout text="21 copper plates" to={at(430, 260)} y={330} from={copper} />
        <Callout text="one bronze ring" to={at(1060, 470)} y={530} from={ring} />
        <Callout text="the king's seal" sub="Rajendra Chola I" to={at(705, 760)} y={740} from={seal} />
      </div>
      {/* the forgery: the same plates, a shade wrong */}
      {split > 0 && (
        <div style={{ position: "absolute", inset: 0, transformOrigin: "40% 55%", transform: `translate(${830 - 140 * (1 - split)}px, 70px) scale(0.7)`, opacity: split }}>
          <Photo style={{ filter: "sepia(.5) hue-rotate(-14deg) saturate(.7) contrast(.85) brightness(1.08) drop-shadow(0 26px 30px rgba(43,30,23,.28))", transform: "rotate(2deg)" }} />
          <div style={{ position: "absolute", left: 420, top: 420 }}>
            <Slam at={copied} rotate={-10} from={1.8}>
              <Stamp word="Spurious" size={120} style={{ background: "rgba(242,233,218,.5)" }} />
            </Slam>
          </div>
        </div>
      )}
      <div style={{ position: "absolute", left: 0, right: 0, top: 56, textAlign: "center", opacity: ramp(frame, copied + 6, 16) }}>
        <div style={{ fontFamily: fonts.display, fontSize: 60, color: ink.kansa }}>Forgers copied them anyway.</div>
        <div style={{ marginTop: 6, fontFamily: fonts.text, fontSize: 26, color: ink.dimOnPatra }}>Historians list dozens of spurious copper-plate grants.</div>
      </div>
      <Sfx at={copper} src="tick" volume={0.5} />
      <Sfx at={ring} src="tick" volume={0.5} />
      <Sfx at={seal} src="tick" volume={0.5} />
      <Sfx at={swapped - 2} src="lock" volume={0.55} />
      <Sfx at={forgers - 6} src="slide" volume={0.5} />
      <Sfx at={copied} src="stamp" volume={0.9} />
    </AbsoluteFill>
  );
}
