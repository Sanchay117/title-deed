import { AbsoluteFill, useCurrentFrame } from "remotion";
import boxes from "../../public/screens/boxes.json";
import { cue, type SceneProps } from "../plan.ts";
import { fonts, ink } from "../theme.ts";
import { Drums, Label, ramp, Sfx, Shake } from "../ui/kit.tsx";
import { BAR_H, Browser, Cam, Night, Note, Ring } from "../ui/parts.tsx";

type Box = { x: number; y: number; w: number; h: number };
const B = boxes as unknown as Record<string, Record<string, Box>>;

/** A whole row of the live check: its label and its value. */
function row(shot: "sale" | "double", label: string): Box {
  const dt = B[shot][`dt:${label}`];
  const dd = Object.entries(B[shot]).find(([k, v]) => k.startsWith("dd:") && v.y === dt.y)![1];
  return { x: dt.x, y: dt.y, w: dd.x + dd.w - dt.x, h: Math.max(dt.h, dd.h) };
}

/** "This is the real sale, on QoreChain's testnet. I'm only a sample plot, but this happened. Buyer A
 *  paid one test QOR. In that same transaction, my title moved, my seller was paid, and receipt
 *  number 76 was written." The site's live check of the sale transaction, row by row. */
export function Sale({ shot }: SceneProps) {
  const frame = useCurrentFrame();
  const sample = cue(shot, "sample");
  const paid = cue(shot, "paid");
  const same = cue(shot, "same");
  const title = cue(shot, "title");
  const seller = cue(shot, "seller");
  const receipt = cue(shot, "receipt");
  const y = (b: Box) => BAR_H + b.y + b.h / 2;
  const pay = row("sale", "payment");
  const t = row("sale", "title");
  const sp = row("sale", "seller paid");
  const nl = row("sale", "Native lane");
  const verdict = B.sale.verdict;
  return (
    <AbsoluteFill>
      <Night glow="50% 40%" />
      <Cam
        w={1920}
        h={1080 + BAR_H}
        keys={[
          [0, 960, 572, 0.84],
          [sample - 10, 960, 572, 0.86],
          [sample + 14, 1000, BAR_H + 300, 1.28],
          [paid - 6, 1000, BAR_H + 330, 1.3],
          [paid + 10, 1110, y(pay), 1.38],
          [same - 4, 1110, y(pay), 1.38],
          [title, 1110, y(t), 1.38],
          [seller, 1110, y(sp), 1.38],
          [receipt, 1110, y(nl) - 10, 1.38],
          [shot.frames, 1110, y(nl) - 16, 1.42],
        ]}
      >
        <Browser name="sale">
          <Ring box={verdict} at={sample} out={paid - 4} color={ink.patina} pad={6} />
          <Ring box={pay} at={paid} out={title - 4} color={ink.gold} pad={6} />
          <Note x={1340} y={pay.y + 12} at={paid + 4} width={330} size={28}>buyer A pays 1 test QOR</Note>
          <Ring box={t} at={title - 2} out={receipt + 40} color={ink.gold} pad={6} />
          <Note x={1340} y={t.y + 12} at={title} width={330} size={28}>title: seller → buyer A</Note>
          <Ring box={sp} at={seller - 2} out={receipt + 40} color={ink.gold} pad={6} />
          <Note x={1340} y={sp.y + 12} at={seller} width={330} size={28}>seller paid</Note>
          <Ring box={nl} at={receipt - 2} color={ink.patinaPale} pad={6} />
          <Note x={1340} y={nl.y + 30} at={receipt + 4} width={330} size={28} color={ink.patinaPale}>Native receipt #76, same block</Note>
        </Browser>
      </Cam>
      <div style={{ position: "absolute", right: 70, top: 46, padding: "12px 22px", borderRadius: 12, background: "rgba(14,32,29,.92)", border: `1px solid ${ink.patina}`, opacity: ramp(frame, sample, 14), transform: `translateY(${(1 - ramp(frame, sample, 14)) * -12}px)` }}>
        <Label color={ink.patinaPale} size={17}>Sample plot · real transaction</Label>
        <div style={{ fontFamily: fonts.mono, fontSize: 20, color: ink.onKansa, marginTop: 4 }}>0x6b69a340…8b006bb379</div>
      </div>
      <Sfx at={4} src="whoosh" volume={0.3} />
      <Sfx at={sample} src="tick" volume={0.5} />
      <Sfx at={paid} src="coin" volume={0.55} />
      <Sfx at={title - 2} src="tick" volume={0.5} />
      <Sfx at={seller - 2} src="coin" volume={0.4} />
      <Sfx at={receipt - 2} src="bell" volume={0.35} />
    </AbsoluteFill>
  );
}

/** "Then buyer B paid, with the second offer. Refused. Title already moved. B's money never left, and
 *  the receipt book stayed at 76." The live check of buyer B's transaction. */
export function Twice({ shot }: SceneProps) {
  const frame = useCurrentFrame();
  const refused = cue(shot, "Refused");
  const title = cue(shot, "Title");
  const money = cue(shot, "money");
  const book = cue(shot, "receipt");
  const y = (b: Box) => BAR_H + b.y + b.h / 2;
  const why = row("double", "why refused");
  const pay = row("double", "payment");
  const nl = row("double", "Native lane");
  const v = B.double.verdict;
  return (
    <AbsoluteFill>
      <Night glow="50% 40%" />
      <Shake hits={[refused]} power={10}>
        <Cam
          w={1920}
          h={1080 + BAR_H}
          keys={[
            [0, 960, 572, 0.84],
            [refused - 8, 980, BAR_H + 420, 1.05],
            [refused + 2, 760, BAR_H + v.y + 20, 2.1],
            [title - 8, 760, BAR_H + v.y + 20, 2.15],
            [title + 8, 1110, y(why), 1.4],
            [money - 4, 1110, y(why), 1.4],
            [money + 10, 1110, y(pay), 1.4],
            [book - 4, 1110, y(pay), 1.4],
            [book + 12, 1110, y(nl), 1.4],
            [shot.frames, 1110, y(nl), 1.44],
          ]}
        >
          <Browser name="double">
            <Ring box={why} at={title} color="#e7898a" pad={6} />
            <Note x={1340} y={why.y + 14} at={title + 4} width={330} size={28} color="#f0a3a3">the title already moved to buyer A</Note>
            <Ring box={pay} at={money} color={ink.gold} pad={6} />
            <Note x={1340} y={pay.y + 14} at={money + 4} width={330} size={28}>B's 1 QOR never left</Note>
            <Ring box={nl} at={book} color={ink.patinaPale} pad={6} />
          </Browser>
        </Cam>
      </Shake>
      <div style={{ position: "absolute", right: 80, top: 640, width: 420, whiteSpace: "nowrap", padding: "22px 28px", borderRadius: 14, background: ink.patra, boxShadow: "0 30px 60px rgba(0,0,0,.45)", opacity: ramp(frame, book + 4, 14), transform: `translateY(${(1 - ramp(frame, book + 4, 14)) * 20}px)` }}>
        <Label color={ink.tamraDeep} size={17}>Receipt book</Label>
        <div style={{ display: "flex", alignItems: "baseline", gap: 16, fontFamily: fonts.display, fontSize: 72, color: ink.kansa, lineHeight: 1.1 }}>
          <span>#76</span>
          <span style={{ fontSize: 38, color: ink.dimOnPatra }}>→</span>
          <span>
            #<Drums at={book + 8} value="76" dur={14} />
          </span>
        </div>
        <div style={{ fontFamily: fonts.text, fontSize: 24, color: ink.dimOnPatra }}>unchanged: nothing written</div>
      </div>
      <Sfx at={4} src="whoosh" volume={0.3} />
      <Sfx at={refused} src="stamp" volume={0.9} />
      <Sfx at={title} src="tick" volume={0.5} />
      <Sfx at={money} src="tick" volume={0.5} />
      <Sfx at={book + 4} src="slide" volume={0.45} />
    </AbsoluteFill>
  );
}
