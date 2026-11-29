import { AbsoluteFill, interpolate, random, useCurrentFrame } from "remotion";
import { cue, type SceneProps } from "../plan.ts";
import { fonts, ink } from "../theme.ts";
import { clamp, easeInOut, ramp, Sfx } from "../ui/kit.tsx";
import { Cam, Paper } from "../ui/parts.tsx";

// A cadastral sheet: a jittered grid of field boundaries with plot 112/4 near the middle.
const XS = [-90, 250, 560, 830, 1130, 1430, 1720, 2010];
const YS = [-70, 150, 380, 660, 930, 1160];
const vx = (i: number, j: number) => XS[i] + (random(`x${i}.${j}`) - 0.5) * (i === 3 || i === 4 ? 40 : 90);
const vy = (i: number, j: number) => YS[j] + (random(`y${i}.${j}`) - 0.5) * (j === 2 || j === 3 ? 40 : 90);
const P = (i: number, j: number) => `${vx(i, j).toFixed(1)},${vy(i, j).toFixed(1)}`;

const ROWS = YS.map((_, j) => `M${XS.map((_, i) => P(i, j)).join(" L")}`);
const COLS = XS.map((_, i) => `M${YS.map((_, j) => P(i, j)).join(" L")}`);
/** The plot: the cell between columns 3 and 4, rows 2 and 3. */
export const PLOT = [P(3, 2), P(4, 2), P(4, 3), P(3, 3)];
export const PLOT_CENTRE = { x: (vx(3, 2) + vx(4, 2) + vx(4, 3) + vx(3, 3)) / 4, y: (vy(3, 2) + vy(4, 2) + vy(4, 3) + vy(3, 3)) / 4 };

/** The survey sheet. `drawn` runs 0 to 1 over the grid; `fill` hatches the plot. */
export function SurveyMap({ plot = 1, drawn = 1, fill = 1, label = 1, ink: line = ink.kansa }: { plot?: number; drawn?: number; fill?: number; label?: number; ink?: string }) {
  const lines = [...ROWS, ...COLS];
  return (
    <svg width={1920} height={1080} viewBox="0 0 1920 1080" style={{ position: "absolute", inset: 0 }}>
      <defs>
        <pattern id="hatch" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(-38)">
          <line x1="0" y1="0" x2="0" y2="14" stroke={ink.tamra} strokeWidth="3" />
        </pattern>
      </defs>
      {lines.map((d, k) => {
        const p = interpolate(drawn, [k / lines.length / 1.6, k / lines.length / 1.6 + 0.4], [0, 1], clamp);
        return <path key={k} d={d} pathLength={1} fill="none" stroke={line} strokeOpacity={0.55} strokeWidth={2.2} strokeDasharray="1" strokeDashoffset={1 - p} strokeLinejoin="round" />;
      })}
      <polygon points={PLOT.join(" ")} fill="url(#hatch)" opacity={0.55 * fill} />
      <polygon points={PLOT.join(" ")} fill={ink.tamra} opacity={0.12 * fill} />
      <polygon points={PLOT.join(" ")} pathLength={1} fill="none" stroke={ink.tamraDeep} strokeWidth={5} strokeDasharray="1" strokeDashoffset={1 - plot} strokeLinejoin="round" />
      {PLOT.map((pt, k) => {
        const [x, y] = pt.split(",").map(Number);
        const o = interpolate(plot, [0.25 * k, 0.25 * k + 0.2], [0, 1], clamp);
        return <circle key={k} cx={x} cy={y} r={9} fill={ink.patra} stroke={ink.tamraDeep} strokeWidth={4} opacity={o} />;
      })}
      <g opacity={label} transform={`translate(${PLOT_CENTRE.x} ${PLOT_CENTRE.y + 26})`}>
        <rect x={-110} y={-62} width={220} height={86} rx={8} fill={ink.patra} opacity={0.9} />
        <text textAnchor="middle" fontFamily={fonts.display} fontSize={72} fill={ink.kansa}>112/4</text>
      </g>
      {/* north arrow */}
      <g transform="translate(1790 150)" opacity={interpolate(drawn, [0.6, 1], [0, 1], clamp)}>
        <circle r={44} fill="none" stroke={line} strokeOpacity={0.6} strokeWidth={2} />
        <path d="M0 -38 L13 12 L0 4 L-13 12 Z" fill={line} />
        <text y={-54} textAnchor="middle" fontFamily={fonts.display} fontSize={34} fill={line}>N</text>
      </g>
    </svg>
  );
}

/** "I'm a plot of land in Lucknow. I was here before the people who own me, and I'll be here long
 *  after them." The plot's boundary is drawn by hand, the sheet around it, then days pass over it. */
export function Open({ shot }: SceneProps) {
  const frame = useCurrentFrame();
  const plot = interpolate(frame, [4, 34], [0, 1], { ...clamp, easing: easeInOut });
  const drawn = interpolate(frame, [22, 92], [0, 1], clamp);
  const fill = ramp(frame, 40, 30);
  const before = cue(shot, "before");
  const after = cue(shot, "after");
  const end = shot.frames;
  // Days pass: a band of light sweeps across the sheet three times as the paper browns.
  const days = interpolate(frame, [before, end], [0, 3.2], clamp);
  const age = interpolate(frame, [before, end], [0, 0.85], clamp);
  const sweep = (days % 1) * 160 - 30;
  const lightOn = interpolate(frame, [before, before + 10, end - 8, end], [0, 1, 1, 0], clamp);
  return (
    <AbsoluteFill>
      <Paper age={age}>
        <Cam
          keys={[
            [0, 990, 520, 1.6],
            [70, 960, 540, 1.0],
            [end, 975, 530, 1.08],
          ]}
        >
          <SurveyMap plot={plot} drawn={drawn} fill={fill} label={ramp(frame, 46, 16)} ink={interpolate(age, [0, 0.85], [0, 1]) > 0.5 ? ink.kansa2 : ink.kansa} />
        </Cam>
        <AbsoluteFill style={{ background: `linear-gradient(105deg, transparent ${sweep - 25}%, rgba(255,236,200,.42) ${sweep}%, transparent ${sweep + 25}%)`, mixBlendMode: "soft-light", opacity: lightOn }} />
        <AbsoluteFill style={{ background: `linear-gradient(105deg, rgba(26,18,11,.14) ${sweep - 60}%, transparent ${sweep - 25}%, transparent ${sweep + 25}%, rgba(26,18,11,.14) ${sweep + 60}%)`, opacity: lightOn }} />
      </Paper>
      <div style={{ position: "absolute", left: 96, top: 80, opacity: ramp(frame, cue(shot, "Lucknow") - 4, 18), transform: `translateY(${(1 - ramp(frame, cue(shot, "Lucknow") - 4, 18)) * 14}px)` }}>
        <div style={{ fontFamily: fonts.mono, fontWeight: 500, fontSize: 19, letterSpacing: 3.2, textTransform: "uppercase", color: ink.tamraDeep }}>Sample plot · QoreChain testnet</div>
        <div style={{ marginTop: 10, fontFamily: fonts.display, fontSize: 58, lineHeight: 1.05, color: ink.kansa }}>Khasra 112/4</div>
        <div style={{ marginTop: 4, fontFamily: fonts.text, fontWeight: 500, fontSize: 30, color: ink.dimOnPatra }}>Gomti Nagar, Lucknow</div>
      </div>
      <Sfx at={4} src="pen" volume={0.5} />
      <Sfx at={26} src="pen" volume={0.35} />
      <Sfx at={after} src="wind" volume={0.5} />
    </AbsoluteFill>
  );
}
