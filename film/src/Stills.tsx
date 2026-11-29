import { AbsoluteFill } from "remotion";
import { PLOT_CENTRE, SurveyMap } from "./scenes/Open.tsx";
import { fonts, ink } from "./theme.ts";
import { Cam, Mark, Paper, Seal, Stamp } from "./ui/parts.tsx";

/** The video's thumbnail: the promise in six words, the plot itself, and the seal. */
export function Thumbnail({ tag }: { tag?: string }) {
  return (
    <AbsoluteFill>
      <Paper age={0.55}>
        <Cam keys={[[0, PLOT_CENTRE.x - 380, PLOT_CENTRE.y + 20, 1.25]]}>
          <SurveyMap />
        </Cam>
      </Paper>
      <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 1180, background: "linear-gradient(90deg, rgba(242,233,218,.96) 70%, rgba(242,233,218,0))" }} />
      <div style={{ position: "absolute", left: 1290, top: 300, transform: "rotate(-9deg)" }}>
        <Stamp word="Sold once" color={ink.patina} size={96} style={{ background: "rgba(242,233,218,.8)" }} />
      </div>
      <div style={{ position: "absolute", left: 1560, top: 700 }}>
        <Seal size={260} seed="thumb" />
      </div>
      <div style={{ position: "absolute", left: 110, top: 150 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <Mark size={72} />
          <div style={{ fontFamily: fonts.display, fontSize: 64, color: ink.kansa }}>Title Deed</div>
        </div>
        <div style={{ marginTop: 40, fontFamily: fonts.display, fontSize: 150, lineHeight: 0.98, color: ink.kansa, width: 1100 }}>
          This land can't
          <br />
          be sold <span style={{ color: ink.lac }}>twice.</span>
        </div>
        <div style={{ marginTop: 44, fontFamily: fonts.text, fontWeight: 600, fontSize: 40, color: ink.dimOnPatra, width: 1000, lineHeight: 1.25 }}>Money, title and receipt in one transaction, sealed with a post-quantum signature.</div>
        <div style={{ marginTop: 34, fontFamily: fonts.mono, fontSize: 26, letterSpacing: 3, color: ink.tamraDeep, textTransform: "uppercase" }}>QoreChain · Cross-VM · live on testnet</div>
      </div>
      {tag && (
        <div style={{ position: "absolute", right: 90, top: 96, display: "flex", alignItems: "center", gap: 16, padding: "14px 28px 12px 24px", borderRadius: 999, background: ink.kansa, color: ink.onKansa, fontFamily: fonts.mono, fontWeight: 500, fontSize: 30, letterSpacing: 5, textTransform: "uppercase" }}>
          <svg width="22" height="24" viewBox="0 0 22 24" aria-hidden>
            <path d="M2 2 L20 12 L2 22 Z" fill={ink.gold} />
          </svg>
          {tag}
        </div>
      )}
    </AbsoluteFill>
  );
}
