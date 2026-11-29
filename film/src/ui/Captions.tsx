import { interpolate, useCurrentFrame } from "remotion";
import { FPS, type Shot, type Word } from "../plan.ts";
import { fonts, ink } from "../theme.ts";
import { clamp } from "./kit.tsx";

/** Breaks a line into caption cards at sentence and clause ends, up to nine words each. */
function cards(words: Word[]): Word[][] {
  const out: Word[][] = [];
  let cur: Word[] = [];
  words.forEach((w, i) => {
    cur.push(w);
    const end = /[.?!]$/.test(w.text);
    const pause = /[,:;]$/.test(w.text) && cur.length >= 3;
    const next = words[i + 1];
    if (end || pause || cur.length >= 9 || (next && next.start - w.end > 0.45)) {
      out.push(cur);
      cur = [];
    }
  });
  if (cur.length) out.push(cur);
  return out;
}

/** Burned-in captions on a dark bronze strip: each word lights as it is spoken. */
export function Captions({ shot }: { shot: Shot }) {
  const frame = useCurrentFrame();
  if (!shot.take) return null;
  const t = (frame - shot.voiceAt) / FPS;
  const all = cards(shot.take.words);
  const i = all.findIndex((c, k) => t >= c[0].start - 0.08 && (k === all.length - 1 ? t <= c.at(-1)!.end + 0.6 : t < all[k + 1][0].start - 0.08));
  if (i < 0) return null;
  const card = all[i];
  const inT = interpolate(t, [card[0].start - 0.08, card[0].start + 0.08], [0, 1], clamp);
  const outT = i === all.length - 1 ? interpolate(t, [card.at(-1)!.end + 0.3, card.at(-1)!.end + 0.6], [1, 0], clamp) : 1;
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 40, display: "flex", justifyContent: "center", pointerEvents: "none", opacity: inT * outT, zIndex: 60 }}>
      <div
        style={{
          position: "relative",
          maxWidth: 1480,
          padding: "12px 30px 10px 34px",
          borderRadius: 6,
          background: "rgba(26,18,11,0.9)",
          boxShadow: "0 14px 40px rgba(0,0,0,0.4)",
          border: "1px solid rgba(226,192,138,0.16)",
          fontFamily: fonts.text,
          fontWeight: 600,
          fontSize: 34,
          lineHeight: 1.3,
          color: ink.onKansa,
          textAlign: "center",
          overflow: "hidden",
        }}
      >
        <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 5, background: ink.tamra }} />
        {card.map((w, k) => (
          <span key={k} style={{ opacity: t >= w.start - 0.05 ? 1 : 0.4 }}>
            {w.text}
            {k < card.length - 1 ? " " : ""}
          </span>
        ))}
      </div>
    </div>
  );
}
