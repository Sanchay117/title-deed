import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { cue, type SceneProps } from "../plan.ts";
import { fonts, ink } from "../theme.ts";
import { clamp, Drums, Label, ramp, rise, Sfx } from "../ui/kit.tsx";
import { Night } from "../ui/parts.tsx";

/** "66% of civil cases in India's district courts are about land or property."
 *  A hundred case files; sixty-six of them turn copper. */
export function Count({ shot }: SceneProps) {
  const frame = useCurrentFrame();
  const at = shot.voiceAt;
  const land = cue(shot, "land");
  return (
    <AbsoluteFill>
      <Night glow="72% 45%" />
      <div style={{ position: "absolute", left: 150, top: 150 }}>
        <Label color={ink.gold} size={19} style={rise(frame, at - 6)}>India's district courts</Label>
        <div style={{ marginTop: 6, fontFamily: fonts.display, fontSize: 300, lineHeight: 1, color: ink.tamra, textShadow: "0 0 60px rgba(176,88,47,.35)" }}>
          <Drums at={at} value="66" dur={26} />
          <span style={{ fontSize: 190 }}>%</span>
        </div>
        <div style={{ ...rise(frame, at + 22), marginTop: 18, width: 760, fontFamily: fonts.text, fontWeight: 500, fontSize: 46, lineHeight: 1.2, color: ink.onKansa }}>
          of civil cases are about <span style={{ color: ink.gold, fontWeight: 700 }}>land or property</span>.
        </div>
        <div style={{ ...rise(frame, land), marginTop: 30, fontFamily: fonts.mono, fontSize: 19, color: ink.dimOnKansa, letterSpacing: 0.5 }}>DAKSH Access to Justice survey · 9,000 litigants · 2016</div>
      </div>
      <svg width={760} height={760} viewBox="0 0 760 760" style={{ position: "absolute", left: 1040, top: 150 }}>
        {Array.from({ length: 100 }, (_, i) => {
          const c = i % 10;
          const r = Math.floor(i / 10);
          const lit = i < 66;
          const p = interpolate(frame, [at + 4 + i * 0.55, at + 10 + i * 0.55], [0, 1], clamp);
          const x = c * 74 + 6;
          const y = r * 74 + 2;
          const fill = lit ? `rgba(176,88,47,${0.25 + 0.75 * p})` : "rgba(239,227,207,.08)";
          return (
            <g key={i} transform={`translate(${x} ${y}) translate(28 34) scale(${lit ? 1 + 0.12 * Math.sin(Math.PI * p) : 1}) translate(-28 -34)`}>
              <path d="M2 2 H40 L54 16 V66 H2 Z" fill={fill} stroke={lit ? `rgba(226,192,138,${0.3 + 0.5 * p})` : "rgba(239,227,207,.18)"} strokeWidth={2} />
              <path d="M40 2 V16 H54" fill="none" stroke={lit ? "rgba(226,192,138,.6)" : "rgba(239,227,207,.18)"} strokeWidth={2} />
              <path d={`M10 30 H${lit ? 44 : 36} M10 40 H38 M10 50 H30`} stroke={lit ? "rgba(26,18,11,.45)" : "rgba(239,227,207,.12)"} strokeWidth={3} strokeLinecap="round" />
            </g>
          );
        })}
      </svg>
      <Label color={ink.dimOnKansa} size={16} style={{ position: "absolute", left: 1046, top: 914, opacity: ramp(frame, at + 50, 16) }}>each file: one case in a hundred</Label>
      <Sfx at={at} src="drums" volume={0.5} />
    </AbsoluteFill>
  );
}
