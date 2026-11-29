import { AbsoluteFill, interpolate, random, useCurrentFrame } from "remotion";
import { cue, cueEnd, type SceneProps } from "../plan.ts";
import { fonts, ink } from "../theme.ts";
import { clamp, easeIn, easeInOut, easeOut, Label, ramp, rise, Sfx, Shake } from "../ui/kit.tsx";
import { Paper } from "../ui/parts.tsx";

const NUMERALS = ["I", "II", "III", "IV", "V"];

/** A witness's wax seal: a pressed red blob with a Roman numeral. */
export function WaxSeal({ n, size = 90, seed }: { n: string; size?: number; seed: string }) {
  const pts = Array.from({ length: 22 }, (_, i) => {
    const a = (i / 22) * Math.PI * 2;
    const k = 46 * (0.9 + 0.1 * random(`${seed}${i}`));
    return `${50 + k * Math.cos(a)},${50 + k * Math.sin(a)}`;
  });
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} style={{ overflow: "visible", display: "block" }}>
      <defs>
        <radialGradient id={`wax-${seed}`} cx="36%" cy="30%" r="78%">
          <stop offset="0" stopColor="#b8443a" />
          <stop offset=".6" stopColor="#7e1d22" />
          <stop offset="1" stopColor={ink.lacInk} />
        </radialGradient>
      </defs>
      <polygon points={pts.join(" ")} fill={`url(#wax-${seed})`} style={{ filter: "drop-shadow(0 6px 10px rgba(43,30,23,.4))" }} />
      <circle cx={50} cy={50} r={33} fill="none" stroke="rgba(0,0,0,.3)" strokeWidth={3} />
      <circle cx={50} cy={50} r={31.5} fill="none" stroke="rgba(255,190,160,.2)" strokeWidth={1.2} />
      <text x={50} y={61} textAnchor="middle" fontFamily={fonts.display} fontSize={n.length > 2 ? 26 : 32} fill={ink.gold}>
        {n}
      </text>
    </svg>
  );
}

// The balance: hung from a ring the scale-holder holds, two pans on chains.
const P = { x: 960, y: 384 };
const L = 330;
const CHAIN = 212;
const BOWL = 118;

/** The beam's angle in degrees (negative: the buyer's side down). */
function beam(frame: number, struck: number, landed: number) {
  if (frame < struck) return 1.4 * Math.sin(frame / 6) * Math.exp(-frame / 16);
  if (frame < landed) {
    const t = frame - struck;
    return -6 * (1 - Math.exp(-t / 5) * Math.cos(t * 0.42));
  }
  const at = landed - struck;
  const from = -6 * (1 - Math.exp(-at / 5) * Math.cos(at * 0.42));
  const t = frame - landed;
  return from * Math.exp(-t / 7) * Math.cos(t * 0.4);
}

function ends(deg: number) {
  const a = (deg * Math.PI) / 180;
  const dx = L * Math.cos(a);
  const dy = L * Math.sin(a);
  return { left: { x: P.x - dx, y: P.y - dy }, right: { x: P.x + dx, y: P.y + dy } };
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** A point on an arc from a to b, lifted by `lift` at the middle. */
const arc = (a: { x: number; y: number }, b: { x: number; y: number }, t: number, lift: number) => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) - lift * Math.sin(Math.PI * t) });

function Pan({ x, y, show }: { x: number; y: number; show: number }) {
  const top = y - CHAIN;
  return (
    <g opacity={show}>
      {[-BOWL + 12, 0, BOWL - 12].map((dx) => (
        <line key={dx} x1={x} y1={top} x2={x + dx} y2={y} stroke="#5e3b22" strokeWidth={dx ? 3 : 2} strokeDasharray="7 4" />
      ))}
      <path d={`M${x - BOWL} ${y} Q ${x} ${y + 84} ${x + BOWL} ${y} Z`} fill="url(#bronze)" stroke="#4a3628" strokeWidth={2} />
      <path d={`M${x - BOWL} ${y} L${x + BOWL} ${y}`} stroke="#e2c08a" strokeWidth={4} strokeLinecap="round" opacity={0.75} />
    </g>
  );
}

/** "Two thousand years ago, Rome sold land by bronze and scales. Before five witnesses, the buyer
 *  struck the scales with bronze, and handed it to the seller. Land and price changed hands in one
 *  act. And against forgers, the deed was bound with a cord, and sealed." Gaius, Institutes 1.119;
 *  Suetonius, Nero 17. */
export function Plates({ shot }: SceneProps) {
  const frame = useCurrentFrame();
  const five = cue(shot, "five");
  const buyer = cue(shot, "buyer");
  const struck = cue(shot, "struck") + 4;
  const handed = cue(shot, "handed");
  const seller = cue(shot, "seller");
  const one = cue(shot, "one");
  const forgers = cue(shot, "forgers");
  const bound = cue(shot, "bound");
  // the seals land just after the word, so their thump doesn't swallow it
  const sealed = cueEnd(shot, "sealed") + 3;
  const landed = handed + 18;

  const deg = beam(frame, struck, landed);
  const { left, right } = ends(deg);
  const lp = { x: left.x, y: left.y + CHAIN };
  const rp = { x: right.x, y: right.y + CHAIN };
  const draw = interpolate(frame, [2, 26], [0, 1], { ...clamp, easing: easeOut });
  const pans = interpolate(frame, [12, 30], [0, 1], { ...clamp, easing: easeOut });

  // the bronze: held up by the buyer, struck down on the scale, handed to the seller
  const held = { x: lp.x - 10, y: lp.y - 190 + 6 * Math.sin(frame / 7) };
  const onLeft = { x: lp.x - 8, y: lp.y - 20 };
  const onRight = { x: rp.x + 6, y: rp.y - 20 };
  const fall = interpolate(frame, [struck - 6, struck], [0, 1], { ...clamp, easing: easeIn });
  const swap = interpolate(frame, [handed, landed], [0, 1], { ...clamp, easing: easeInOut });
  const bronze = frame < struck ? { x: lerp(held.x, onLeft.x, fall), y: lerp(held.y, onLeft.y, fall) } : arc(onLeft, onRight, swap, 230);
  const bronzeShow = ramp(frame, buyer - 6, 10);
  // the land: on the seller's pan, handed to the buyer in the same act
  const landRight = { x: rp.x, y: rp.y - 52 };
  const landLeft = { x: lp.x, y: lp.y - 52 };
  const land = arc(landRight, landLeft, swap, 110);
  const landShow = ramp(frame, 30, 14);
  const tags = 1 - ramp(frame, handed - 4, 8);

  const box = ramp(frame, one - 2, 16);
  const away = interpolate(frame, [forgers - 4, forgers + 14], [0, 1], { ...clamp, easing: easeInOut });
  const tablet = interpolate(frame, [forgers - 2, forgers + 16], [0, 1], { ...clamp, easing: easeOut });
  const cord = interpolate(frame, [bound - 2, bound + 12], [0, 1], { ...clamp, easing: easeInOut });
  const hit = interpolate(frame, [struck, struck + 14], [0, 1], clamp);

  return (
    <AbsoluteFill>
      <Paper age={0.3} />
      {/* the act: bronze and scales */}
      <div style={{ position: "absolute", inset: 0, opacity: 1 - away, transform: `translateX(${-220 * away}px)` }}>
        <Shake hits={[struck]} power={5}>
          <svg style={{ position: "absolute", inset: 0, width: 1920, height: 1080, overflow: "visible" }}>
            <defs>
              <linearGradient id="bronze" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#c99a62" />
                <stop offset=".5" stopColor="#8a5a35" />
                <stop offset="1" stopColor="#4a3628" />
              </linearGradient>
              <radialGradient id="lump" cx="35%" cy="30%" r="80%">
                <stop offset="0" stopColor="#e0b27a" />
                <stop offset=".55" stopColor="#a8723f" />
                <stop offset="1" stopColor="#5e3b22" />
              </radialGradient>
              <pattern id="hatch-pan" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <line x1="0" y1="0" x2="0" y2="12" stroke={ink.tamra} strokeWidth="3" opacity=".55" />
              </pattern>
            </defs>
            {/* ring and rod: the scale-holder's grip */}
            <g opacity={draw}>
              <circle cx={P.x} cy={P.y - 150} r={26} fill="none" stroke="url(#bronze)" strokeWidth={9} />
              <line x1={P.x} y1={P.y - 124} x2={P.x} y2={P.y} stroke="#6e4527" strokeWidth={10} strokeLinecap="round" />
            </g>
            <Pan x={lp.x} y={lp.y} show={pans} />
            <Pan x={rp.x} y={rp.y} show={pans} />
            {/* the beam, its pointer and its pivot */}
            <g opacity={draw}>
              <line x1={lerp(P.x, left.x, draw)} y1={lerp(P.y, left.y, draw)} x2={lerp(P.x, right.x, draw)} y2={lerp(P.y, right.y, draw)} stroke="#7d4f2c" strokeWidth={16} strokeLinecap="round" />
              <line x1={lerp(P.x, left.x, draw)} y1={lerp(P.y, left.y, draw) - 4} x2={lerp(P.x, right.x, draw)} y2={lerp(P.y, right.y, draw) - 4} stroke="#c99a62" strokeWidth={4} strokeLinecap="round" opacity={0.8} />
              <line x1={P.x} y1={P.y} x2={P.x + 70 * Math.sin((deg * Math.PI) / 180)} y2={P.y - 70 * Math.cos((deg * Math.PI) / 180)} stroke="#4a3628" strokeWidth={6} strokeLinecap="round" />
              <circle cx={left.x} cy={left.y} r={11 * draw} fill="#6e4527" />
              <circle cx={right.x} cy={right.y} r={11 * draw} fill="#6e4527" />
              <circle cx={P.x} cy={P.y} r={17} fill="#4a3628" stroke="#c99a62" strokeWidth={4} />
            </g>
            {/* the land: a plot on the seller's pan */}
            <g opacity={landShow} transform={`translate(${land.x} ${land.y})`}>
              <rect x={-46} y={-46} width={92} height={92} fill={ink.patra} />
              <rect x={-46} y={-46} width={92} height={92} fill="url(#hatch-pan)" stroke={ink.tamra} strokeWidth={4} />
              {[
                [-46, -46],
                [46, -46],
                [-46, 46],
                [46, 46],
              ].map(([x, y]) => (
                <circle key={`${x}${y}`} cx={x} cy={y} r={6} fill={ink.patra} stroke={ink.tamra} strokeWidth={3} />
              ))}
            </g>
            {/* the bronze */}
            <g opacity={bronzeShow} transform={`translate(${bronze.x} ${bronze.y}) rotate(${-8 + 30 * swap})`}>
              <polygon points="-40,-6 -24,-26 8,-28 34,-16 42,6 22,20 -14,22 -36,12" fill="url(#lump)" stroke="#4a3628" strokeWidth={2.5} />
              <path d="M-22 -14 L4 -18" stroke="rgba(255,236,200,.55)" strokeWidth={3} strokeLinecap="round" />
            </g>
            {/* the strike rings out */}
            {hit > 0 && hit < 1 && <circle cx={onLeft.x} cy={onLeft.y + 18} r={40 + 160 * hit} fill="none" stroke={ink.gold} strokeWidth={5 * (1 - hit)} opacity={1 - hit} />}
            {/* who is who */}
            <g fontFamily={fonts.text} fontWeight={600} fontSize={32} textAnchor="middle" fill={ink.kansa}>
              <text x={lp.x} y={lp.y + 104} opacity={ramp(frame, buyer - 2, 12)}>buyer</text>
              <text x={rp.x} y={rp.y + 104} opacity={ramp(frame, seller - 6, 12)}>seller</text>
            </g>
            <g fontFamily={fonts.mono} fontSize={20} letterSpacing={2} fill={ink.tamraDeep}>
              <text x={rp.x + BOWL + 22} y={landRight.y + 8} opacity={landShow * tags}>THE LAND</text>
              <text x={held.x - 56} y={held.y + 8} textAnchor="end" opacity={bronzeShow * tags * (1 - fall)}>BRONZE</text>
            </g>
          </svg>
        </Shake>
        {/* one act: both moves inside one frame */}
        <div style={{ position: "absolute", left: 480, top: 330, width: 960, height: 470, borderRadius: 28, border: `3px solid ${ink.tamraDeep}`, opacity: box, transform: `scale(${1.03 - 0.03 * box})` }} />
        <div style={{ position: "absolute", left: 480, width: 960, top: 776, display: "flex", justifyContent: "center", opacity: box }}>
          <span style={{ padding: "0 22px", background: ink.patra, fontFamily: fonts.display, fontSize: 42, color: ink.tamraDeep, lineHeight: 1.1 }}>one act</span>
        </div>
      </div>

      {/* the deed on a wax tablet, bound with a cord through two holes */}
      {tablet > 0 && (
        <div style={{ position: "absolute", inset: 0, opacity: tablet, transform: `translateX(${340 * (1 - tablet)}px)` }}>
          <div style={{ position: "absolute", left: 470, top: 390, width: 980, height: 430, borderRadius: 20, background: "linear-gradient(170deg, #a7744a 0%, #7d4f2c 48%, #5a3720 100%)", boxShadow: "0 30px 60px rgba(43,30,23,.35), inset 0 0 0 2px rgba(255,214,170,.2)" }}>
            <div style={{ position: "absolute", inset: 0, borderRadius: 20, backgroundImage: "repeating-linear-gradient(178deg, rgba(0,0,0,.06) 0 2px, transparent 2px 11px)" }} />
            {[
              [30, 140],
              [270, 140],
            ].map(([top, h]) => (
              <div key={top} style={{ position: "absolute", left: 34, right: 34, top, height: h, borderRadius: 10, background: "linear-gradient(160deg, #3a2a1e, #22170f)", boxShadow: "inset 0 4px 10px rgba(0,0,0,.6)", padding: "26px 30px", display: "flex", flexDirection: "column", gap: 18 }}>
                {[0, 1, 2].map((k) => (
                  <div key={k} style={{ height: 3, width: `${50 + 40 * random(`line${top}${k}`)}%`, background: "rgba(239,227,207,.2)", borderRadius: 2 }} />
                ))}
              </div>
            ))}
          </div>
          <svg style={{ position: "absolute", inset: 0, width: 1920, height: 1080, overflow: "visible" }}>
            <rect x={504} y={578} width={912} height={64} rx={10} fill="#5a3720" stroke="rgba(0,0,0,.25)" strokeWidth={2} />
            <circle cx={560} cy={610} r={16} fill="#1a120b" />
            <circle cx={1360} cy={610} r={16} fill="#1a120b" />
            {/* the cord comes up out of one hole and goes down into the other */}
            <path d="M560 610 C 760 596, 1160 624, 1360 610" fill="none" stroke="#e3d2a8" strokeWidth={11} strokeLinecap="round" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - cord} />
            <path d="M560 610 C 760 596, 1160 624, 1360 610" fill="none" stroke="#9c8460" strokeWidth={11} strokeDasharray="3 9" opacity={0.7 * ramp(frame, bound + 10, 6)} />
            <path d="M548 600 A16 16 0 0 0 548 620" fill="none" stroke="rgba(0,0,0,.55)" strokeWidth={4} opacity={cord} />
            <path d="M1372 600 A16 16 0 0 1 1372 620" fill="none" stroke="rgba(0,0,0,.55)" strokeWidth={4} opacity={cord} />
          </svg>
        </div>
      )}

      {/* the five witnesses, who end up as the five seals on the cord */}
      {NUMERALS.map((n, i) => {
        const pop = interpolate(frame, [five + 4 * i, five + 4 * i + 6, five + 4 * i + 10], [0, 1.12, 1], clamp);
        const fly = interpolate(frame, [sealed - 12 + 2 * i, sealed + 2 * i], [0, 1], { ...clamp, easing: easeIn });
        const from = { x: 1266 + 118 * i, y: 150 };
        const to = { x: 960 + 160 * (i - 2), y: 610 };
        const p = arc(from, to, fly, 120);
        const land = interpolate(frame, [sealed + 2 * i, sealed + 2 * i + 3, sealed + 2 * i + 8], [1.25, 0.94, 1], clamp);
        const size = lerp(92, 78, fly);
        const scale = (frame < sealed + 2 * i ? pop : land) * (fly > 0 && fly < 1 ? 1.1 : 1);
        return (
          <div key={n} style={{ position: "absolute", left: p.x - size / 2, top: p.y - size / 2, transform: `scale(${scale})`, zIndex: 5 }}>
            <WaxSeal n={n} size={size} seed={`witness${i}`} />
          </div>
        );
      })}
      <Label color={ink.tamraDeep} size={19} style={{ position: "absolute", left: 1208, width: 590, top: 214, textAlign: "center", opacity: ramp(frame, five + 8, 12) * (1 - away) }}>
        five witnesses
      </Label>

      {/* the words */}
      <div style={{ position: "absolute", left: 96, top: 84, opacity: 1 - away }}>
        <div style={rise(frame, 2)}>
          <Label color={ink.tamraDeep} size={19}>Rome · about 2,000 years ago</Label>
          <div style={{ marginTop: 8, fontFamily: fonts.display, fontSize: 64, color: ink.kansa, lineHeight: 1.05 }}>By bronze and scales.</div>
          <div style={{ marginTop: 8, fontFamily: fonts.mono, fontSize: 20, color: ink.dimOnPatra }}>per aes et libram · Gaius, Institutes 1.119</div>
        </div>
      </div>
      <div style={{ position: "absolute", left: 96, top: 84, ...rise(frame, forgers + 4) }}>
        <Label color={ink.tamraDeep} size={19}>Against forgers</Label>
        <div style={{ marginTop: 8, fontFamily: fonts.display, fontSize: 64, color: ink.kansa, lineHeight: 1.05 }}>Bound with a cord, and sealed.</div>
        <div style={{ marginTop: 8, fontFamily: fonts.mono, fontSize: 20, color: ink.dimOnPatra }}>tablets bored, a cord passed through · Suetonius, Nero 17</div>
      </div>

      <Sfx at={2} src="ring" volume={0.35} />
      {NUMERALS.map((n, i) => (
        <Sfx key={n} at={five + 4 * i} src="tick" volume={0.45} />
      ))}
      <Sfx at={struck} src="clank" volume={0.85} />
      <Sfx at={handed} src="whoosh" volume={0.35} />
      <Sfx at={landed - 2} src="coin" volume={0.4} />
      <Sfx at={one - 2} src="low" volume={0.4} />
      <Sfx at={forgers - 4} src="slide" volume={0.5} />
      <Sfx at={forgers + 6} src="wood" volume={0.6} />
      <Sfx at={bound - 2} src="cord" volume={0.5} />
      <Sfx at={sealed} src="seal" volume={0.8} />
      <Sfx at={sealed + 4} src="seal" volume={0.45} />
      <Sfx at={sealed + 8} src="seal" volume={0.3} />
    </AbsoluteFill>
  );
}
