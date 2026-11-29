import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { cue, type SceneProps } from "../plan.ts";
import { fonts, ink } from "../theme.ts";
import { clamp, easeInOut, easeOut, Label, ramp, Sfx, Shake, Slam } from "../ui/kit.tsx";
import { Engraving, Stamp } from "../ui/parts.tsx";

const AXIS = 590;
const M1 = 620;
const M2 = 1300;

function Coin({ x, y, label = "money", dim = false }: { x: number; y: number; label?: string; dim?: boolean }) {
  return (
    <div style={{ position: "absolute", left: x - 46, top: y - 46, width: 92, height: 92, borderRadius: 46, background: `radial-gradient(circle at 35% 30%, #e7a77c, ${ink.tamra} 55%, ${ink.tamraDeep})`, boxShadow: "0 10px 24px rgba(0,0,0,.45), inset 0 0 0 5px rgba(255,220,190,.25)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: fonts.mono, fontWeight: 500, fontSize: 17, color: ink.patra, letterSpacing: 1, opacity: dim ? 0.9 : 1 }}>
      {label}
    </div>
  );
}

function Deed({ x, y }: { x: number; y: number }) {
  return (
    <div style={{ position: "absolute", left: x - 42, top: y - 54, width: 84, height: 108, borderRadius: 6, background: ink.patra2, boxShadow: "0 10px 24px rgba(0,0,0,.45)", padding: "14px 12px", display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ fontFamily: fonts.display, fontSize: 18, color: ink.kansa, lineHeight: 1 }}>Title</div>
      {[1, 0.8, 0.9, 0.6].map((w, i) => (
        <div key={i} style={{ height: 5, width: `${w * 100}%`, borderRadius: 3, background: ink.patra3 }} />
      ))}
      <div style={{ marginTop: "auto", alignSelf: "flex-end", width: 24, height: 24, borderRadius: 12, background: ink.lac }} />
    </div>
  );
}

/** "Most land is sold in two places. The money crosses at a bank. The title crosses at a registrar.
 *  And in the gap between them, a seller can take your money, and sell me again." */
export function Gap({ shot }: SceneProps) {
  const frame = useCurrentFrame();
  const two = cue(shot, "two");
  const money = cue(shot, "money");
  const title = cue(shot, "title");
  const gap = cue(shot, "gap");
  const seller = cue(shot, "seller");
  const again = cue(shot, "sell", 1);
  const lanes = ramp(frame, 6, 24);
  const coin = interpolate(frame, [money - 4, money + 20], [0, 1], { ...clamp, easing: easeInOut });
  const deed = interpolate(frame, [title - 4, title + 22], [0, 1], { ...clamp, easing: easeInOut });
  const bracket = interpolate(frame, [gap - 4, gap + 16], [0, 1], { ...clamp, easing: easeOut });
  const other = interpolate(frame, [seller, seller + 18], [0, 1], { ...clamp, easing: easeInOut });
  const lane = (y: number, name: string, sub: string, o: number) => (
    <>
      <div style={{ position: "absolute", left: 170, top: y - 2, width: 1580 * o, height: 4, background: "rgba(226,192,138,.35)", borderRadius: 2 }} />
      <div style={{ position: "absolute", left: 170, top: y - 66, opacity: o }}>
        <div style={{ fontFamily: fonts.display, fontSize: 40, color: ink.onKansa, lineHeight: 1 }}>{name}</div>
        <Label color={ink.gold} size={16} style={{ marginTop: 4 }}>{sub}</Label>
      </div>
    </>
  );
  const marker = (x: number, y: number, text: string, p: number) => (
    <div style={{ opacity: p }}>
      <div style={{ position: "absolute", left: x - 1.5, top: Math.min(y, AXIS), width: 3, height: Math.abs(AXIS - y) * p, background: ink.gold, transformOrigin: "top" }} />
      <div style={{ position: "absolute", left: x - 9, top: AXIS - 9, width: 18, height: 18, borderRadius: 9, background: ink.gold }} />
      <Label color={ink.gold} size={17} style={{ position: "absolute", left: x - 100, width: 200, textAlign: "center", top: AXIS + 22 }}>{text}</Label>
    </div>
  );
  return (
    <AbsoluteFill>
      <Engraving src="broken-bridge-2400.webp" frames={shot.frames} from={[62, 60, 1.05]} to={[72, 62, 1.18]} shade={0.66} />
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(26,18,11,.55), rgba(26,18,11,.15) 40%, rgba(26,18,11,.6))" }} />
      <Shake hits={[again]}>
        <div style={{ position: "absolute", left: 170, top: 84, opacity: ramp(frame, two - 6, 18) }}>
          <Label color={ink.gold} size={19}>How land is sold today</Label>
          <div style={{ marginTop: 10, fontFamily: fonts.display, fontSize: 64, color: ink.onKansa, lineHeight: 1.05 }}>Two systems, two moments.</div>
        </div>
        {lane(400, "Bank", "the money", lanes)}
        {lane(790, "Registrar", "the title", lanes)}
        <div style={{ position: "absolute", left: 170, top: AXIS - 1, width: 1580 * lanes, height: 2, background: "rgba(239,227,207,.25)" }} />
        <Label color={ink.dimOnKansa} size={15} style={{ position: "absolute", left: 1640, top: AXIS - 34, opacity: lanes }}>time →</Label>
        {/* the gap, between the two moments */}
        <div style={{ position: "absolute", left: M1, top: 330, width: (M2 - M1) * bracket, height: 540, background: "rgba(159,34,40,.2)", borderLeft: `3px solid ${ink.lac}`, borderRight: bracket > 0.98 ? `3px solid ${ink.lac}` : undefined, opacity: bracket }} />
        <div style={{ position: "absolute", left: M1, width: M2 - M1, top: 655, textAlign: "center", fontFamily: fonts.display, fontSize: 58, color: "#e7898a", opacity: ramp(frame, gap + 6, 14) }}>the gap</div>
        {marker(M1, 400, "moment one", ramp(frame, money + 16, 12))}
        {marker(M2, 790, "moment two", ramp(frame, title + 18, 12))}
        {coin > 0 && <Coin x={260 + (M1 - 260) * coin} y={400} />}
        {deed > 0 && <Deed x={260 + (M2 - 260) * deed} y={790} />}
        {/* another buyer's money slips in while the title has not moved */}
        {other > 0 && <Coin x={(M1 + M2) / 2} y={140 + 260 * other} label="money" dim />}
        {other > 0 && <Label color={ink.onKansa} size={16} style={{ position: "absolute", left: (M1 + M2) / 2 + 60, top: 120 + 260 * other, opacity: other }}>a second buyer</Label>}
        <div style={{ position: "absolute", left: M1, width: M2 - M1, top: 452, display: "flex", justifyContent: "center" }}>
          <Slam at={again} rotate={-7}>
            <Stamp word="Sold again" color="#d4524f" size={84} style={{ background: "rgba(26,18,11,.35)" }} />
          </Slam>
        </div>
      </Shake>
      <Sfx at={money - 4} src="coin" volume={0.6} />
      <Sfx at={title - 4} src="slide" volume={0.5} />
      <Sfx at={gap - 4} src="low" volume={0.5} />
      <Sfx at={seller} src="coin" volume={0.45} />
      <Sfx at={again} src="stamp" volume={0.9} />
    </AbsoluteFill>
  );
}
