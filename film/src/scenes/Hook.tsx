import type { CSSProperties } from "react";
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import { cue, type SceneProps } from "../plan.ts";
import { fonts, ink } from "../theme.ts";
import { clamp, easeInOut, easeOut, ramp, Sfx } from "../ui/kit.tsx";
import { Cam, Paper, Seal, UrlPill } from "../ui/parts.tsx";
import { SurveyMap } from "./Open.tsx";

/** One of the two real offers the seller signed on 29 Nov (web/public/offer-a.txt and buyer B's). */
export function OfferSlip({ buyer, address, style }: { buyer: string; address: string; style?: CSSProperties }) {
  const rows: [string, string][] = [
    ["plot", "1 · Khasra 112/4 (sample)"],
    ["sale", "1"],
    ["seller", "0x57f0…4d64"],
    ["buyer", address],
    ["price", "1.000000 QOR"],
    ["deed", "sha256 13b969ee…8fd3"],
  ];
  return (
    <div style={{ position: "absolute", width: 600, padding: "30px 34px 26px", borderRadius: 10, background: ink.patra2, boxShadow: "0 30px 60px rgba(43,30,23,.35), 0 2px 0 rgba(255,255,255,.4) inset", border: `1px solid ${ink.patra3}`, ...style }}>
      <div style={{ fontFamily: fonts.mono, fontSize: 17, letterSpacing: 3, textTransform: "uppercase", color: ink.tamraDeep }}>Title Deed · sale offer</div>
      <div style={{ marginTop: 6, fontFamily: fonts.display, fontSize: 46, color: ink.kansa, lineHeight: 1.1 }}>To {buyer}</div>
      <div style={{ marginTop: 18, display: "grid", gridTemplateColumns: "110px 1fr", rowGap: 6, fontFamily: fonts.mono, fontSize: 21, color: ink.kansa }}>
        {rows.map(([k, v]) => (
          <div key={k} style={{ display: "contents" }}>
            <span style={{ color: ink.dimOnPatra }}>{k}</span>
            <span style={{ fontWeight: k === "buyer" ? 500 : 400, color: k === "buyer" ? ink.tamraDeep : ink.kansa }}>{v}</span>
          </div>
        ))}
      </div>
      <div style={{ marginTop: 18, display: "flex", alignItems: "center", gap: 16, borderTop: `1px dashed ${ink.patra3}`, paddingTop: 14 }}>
        <Seal size={74} seed={buyer} />
        <div style={{ fontFamily: fonts.text, fontSize: 22, lineHeight: 1.25, color: ink.dimOnPatra }}>
          Signed by the seller
          <br />
          <span style={{ fontFamily: fonts.mono, fontSize: 18, color: ink.lac }}>ML-DSA-87</span>
        </div>
      </div>
    </div>
  );
}

/** A region of a real screenshot (CSS pixels), shown `width` pixels wide. */
export function Crop({ name, x, y, w, h, width, style }: { name: string; x: number; y: number; w: number; h: number; width: number; style?: CSSProperties }) {
  const s = width / w;
  return (
    <div style={{ position: "absolute", width, height: h * s, overflow: "hidden", ...style }}>
      <Img src={staticFile(`screens/${name}.png`)} style={{ position: "absolute", left: -x * s, top: -y * s, width: 1920 * s, height: 1080 * s, maxWidth: "none" }} />
    </div>
  );
}

/** "On 29 November, my seller signed me over to two different buyers. Only one of them got me."
 *  Both real offers land on the sheet; then the live site says who owns the plot now. */
export function Hook({ shot }: SceneProps) {
  const frame = useCurrentFrame();
  const a = cue(shot, "signed") - 6;
  const b = cue(shot, "two") - 2;
  const only = cue(shot, "Only") - 4;
  const inA = interpolate(frame, [a, a + 16], [0, 1], { ...clamp, easing: easeOut });
  const inB = interpolate(frame, [b, b + 16], [0, 1], { ...clamp, easing: easeOut });
  const part = interpolate(frame, [only, only + 22], [0, 1], { ...clamp, easing: easeInOut });
  const panel = ramp(frame, only + 8, 20);
  const owner = ramp(frame, cue(shot, "got") - 2, 12);
  // The live panel from the site's hero: x 380 to 1540, y 972 to 1052 in the screenshot.
  const crop = { x: 380, y: 972, w: 1160, h: 80 };
  const width = 1500;
  const s = width / crop.w;
  return (
    <AbsoluteFill>
      <Paper age={0.85}>
        <Cam keys={[[0, 975, 530, 1.08], [shot.frames, 990, 520, 1.16]]}>
          <div style={{ filter: "blur(2px)", opacity: 0.75 }}>
            <SurveyMap ink={ink.kansa2} />
          </div>
        </Cam>
        <AbsoluteFill style={{ background: `rgba(242,233,218,${0.25 + 0.35 * part})` }} />
      </Paper>
      <OfferSlip
        buyer="buyer A"
        address="0x730b…60c3"
        style={{ left: 250, top: 200, transformOrigin: "50% 50%", transform: `translate(${(1 - inA) * -900 - 40 * part}px, ${-150 * part}px) rotate(${-5 + 2 * part}deg) scale(${1 - 0.2 * part})`, opacity: inA, boxShadow: part > 0 ? `0 0 ${50 * part}px rgba(226,192,138,${0.9 * part}), 0 30px 60px rgba(43,30,23,.35)` : undefined }}
      />
      <OfferSlip
        buyer="buyer B"
        address="0x3984…b1dc"
        style={{ left: 1060, top: 230, transformOrigin: "50% 50%", transform: `translate(${(1 - inB) * 900 + 40 * part}px, ${-130 * part}px) rotate(${4 - 1 * part}deg) scale(${1 - 0.2 * part})`, opacity: inB * (1 - 0.55 * part), filter: `saturate(${1 - 0.8 * part})` }}
      />
      <div style={{ position: "absolute", left: (1920 - width) / 2, top: 720, opacity: panel, transform: `translateY(${(1 - panel) * 40}px)` }}>
        <Crop name="hero" {...crop} width={width} style={{ position: "relative", borderRadius: 18, boxShadow: "0 30px 70px rgba(26,18,11,.45)" }} />
        {/* plot #1 owner: buyer A, ringed in gold */}
        <div style={{ position: "absolute", left: (682 - crop.x - 14) * s, top: (990 - crop.y - 10) * s, width: (279 + 10) * s, height: (41 + 20) * s, borderRadius: 14, border: `4px solid ${ink.gold}`, boxShadow: `0 0 24px ${ink.gold}`, opacity: owner, transform: `scale(${1.15 - 0.15 * owner})` }} />
      </div>
      {panel > 0 && <UrlPill at={only + 8} style={{ left: (1920 - 380) / 2, top: 620 }} />}
      <Sfx at={a} src="slide" volume={0.55} />
      <Sfx at={b} src="slide" volume={0.55} />
      <Sfx at={only + 8} src="whoosh" volume={0.35} />
      <Sfx at={cue(shot, "got") - 2} src="tick" volume={0.6} />
    </AbsoluteFill>
  );
}
