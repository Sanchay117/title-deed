import { AbsoluteFill, interpolate, Sequence, useCurrentFrame } from "remotion";
import { cue, type SceneProps } from "../plan.ts";
import { fonts, ink } from "../theme.ts";
import { clamp, Engrave, Label, ramp, rise, Sfx, Shake, Slam } from "../ui/kit.tsx";
import { Cam, Engraving, Mark, Paper, Stamp } from "../ui/parts.tsx";
import { PLOT_CENTRE, SurveyMap } from "./Open.tsx";

/** The last frame of the film: the plot, sold once, and where to try to take it. */
export function EndCard({ sold, come, frames }: { sold: number; come: number; frames: number }) {
  const frame = useCurrentFrame();
  const panel = ramp(frame, 0, 20);
  return (
    <AbsoluteFill>
      <Paper age={0.5}>
        <Cam keys={[[0, PLOT_CENTRE.x + 380, PLOT_CENTRE.y + 10, 1.02], [frames, PLOT_CENTRE.x + 380, PLOT_CENTRE.y + 10, 1.08]]}>
          <SurveyMap ink={ink.kansa2} />
          <div style={{ position: "absolute", left: PLOT_CENTRE.x - 190, top: PLOT_CENTRE.y - 150, width: 380, display: "flex", justifyContent: "center" }}>
            <Slam at={sold} rotate={-9} from={2}>
              <Stamp word="Sold once" color={ink.patina} size={78} style={{ background: "rgba(242,233,218,.75)" }} />
            </Slam>
          </div>
        </Cam>
      </Paper>
      <div style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: 860, background: `linear-gradient(90deg, rgba(242,233,218,0), rgba(242,233,218,.94) 18%)`, opacity: panel }} />
      <div style={{ position: "absolute", left: 1150, top: 200, width: 700 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 26, ...rise(frame, 6) }}>
          <Mark size={104} />
          <div style={{ fontFamily: fonts.display, fontSize: 104, color: ink.kansa, lineHeight: 1 }}>Title Deed</div>
        </div>
        <div style={{ ...rise(frame, 14), marginTop: 24, fontFamily: fonts.text, fontWeight: 500, fontSize: 38, lineHeight: 1.25, color: ink.onPatra }}>Land that moves only with the money.</div>
        <div style={{ ...rise(frame, come - 4), marginTop: 56, display: "inline-flex", alignItems: "center", gap: 18, padding: "18px 30px", borderRadius: 999, background: ink.kansa, boxShadow: come <= frame ? `0 0 ${30 * Math.max(0, 1 - (frame - come) / 30)}px ${ink.gold}` : undefined }}>
          <span style={{ width: 14, height: 14, borderRadius: 7, background: ink.patina, boxShadow: `0 0 12px ${ink.patina}` }} />
          <span style={{ fontFamily: fonts.mono, fontSize: 38, color: ink.onKansa }}>title-deed.vercel.app</span>
        </div>
        <div style={{ ...rise(frame, come + 6), marginTop: 22, fontFamily: fonts.display, fontSize: 46, color: ink.tamraDeep }}>Try to take the plot.</div>
        <div style={{ ...rise(frame, come + 16), marginTop: 70, fontFamily: fonts.mono, fontSize: 19, letterSpacing: 1, color: ink.dimOnPatra, lineHeight: 1.6 }}>
          Built on QoreChain · Cross-VM
          <br />
          Build Before Q-Day · testnet, no wallet needed
        </div>
      </div>
    </AbsoluteFill>
  );
}

/** "Keys will fall. A deed shouldn't fall with them. I'm still here. Sold once. Come and try to take me." */
export function Close({ shot }: SceneProps) {
  const frame = useCurrentFrame();
  const keysW = cue(shot, "Keys");
  const deed = cue(shot, "deed");
  const here = cue(shot, "I'm") - 6;
  const sold = cue(shot, "Sold");
  const come = cue(shot, "Come");
  const end = interpolate(frame, [here, here + 14], [0, 1], clamp);
  return (
    <AbsoluteFill>
      {end < 1 && (
        <AbsoluteFill style={{ opacity: 1 - end }}>
          <Engraving src="ruins-2400.webp" frames={here + 14} from={[30, 70, 1.04]} to={[36, 74, 1.12]} shade={0.35} />
          <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(26,18,11,.7) 0%, rgba(26,18,11,.25) 55%, rgba(26,18,11,.55) 100%)" }} />
          <div style={{ position: "absolute", left: 120, top: 150, fontFamily: fonts.display, color: ink.onKansa }}>
            <div style={{ fontSize: 130, lineHeight: 1 }}>
              <Engrave at={keysW - 2} text="Keys will fall." per={1.4} />
            </div>
            <div style={{ marginTop: 24, fontSize: 70, color: ink.gold }}>
              <Engrave at={deed - 4} text="A deed shouldn't fall with them." per={0.9} />
            </div>
          </div>
        </AbsoluteFill>
      )}
      {end > 0 && (
        <AbsoluteFill style={{ opacity: end }}>
          <Shake hits={[sold]} power={6}>
            <Sequence from={here} name="end card">
              <EndCard sold={sold - here} come={come - here} frames={shot.frames - here} />
            </Sequence>
          </Shake>
        </AbsoluteFill>
      )}
      <Label color={ink.gold} size={16} style={{ position: "absolute", left: 120, top: 84, opacity: (1 - end) * ramp(frame, 4, 14) }}>Title Deed · QoreChain testnet</Label>
      <Sfx at={keysW} src="low" volume={0.5} />
      <Sfx at={sold} src="stamp" volume={0.85} />
    </AbsoluteFill>
  );
}
