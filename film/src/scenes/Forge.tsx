import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import boxes from "../../public/screens/boxes.json";
import { cue, type SceneProps } from "../plan.ts";
import { fonts, ink } from "../theme.ts";
import { clamp, Engrave, Label, ramp, rise, Sfx, Shake } from "../ui/kit.tsx";
import { BAR_H, Browser, Cam, Cursor, Night, Note, Ring } from "../ui/parts.tsx";

type Box = { x: number; y: number; w: number; h: number };
const F = boxes.forge as unknown as Record<string, Box>;

/** "You can try it too. No wallet. Press forge, and your browser makes a fresh post-quantum key and
 *  signs an offer for me. The chain checks it. Genuine. The contract still says no. A perfect
 *  signature from the wrong hand is still the wrong hand." A real forge attempt on the live site,
 *  one screenshot each time its log grew, then the line itself. */
export function Forge({ shot }: SceneProps) {
  const frame = useCurrentFrame();
  const press = cue(shot, "Press");
  const forge = cue(shot, "forge");
  const browser = cue(shot, "browser");
  const key = cue(shot, "key");
  const signs = cue(shot, "signs");
  const chain = cue(shot, "chain");
  const genuine = cue(shot, "Genuine");
  const contract = cue(shot, "contract");
  const no = cue(shot, "no", 1);
  const perfect = cue(shot, "perfect");
  const click = forge + 2;
  // Which real capture is on screen: the log as it stood at each moment.
  const name = frame < click + 8 ? "forge-0" : frame < browser ? "forge-1" : frame < signs ? "forge-2" : frame < contract - 4 ? "forge-3" : "forge-done";
  const y = (b: Box) => BAR_H + b.y + b.h / 2;
  const card = interpolate(frame, [perfect - 8, perfect + 8], [0, 1], clamp);
  const btn = F.button;
  return (
    <AbsoluteFill>
      <Night glow="40% 40%" />
      {card < 1 && (
        <AbsoluteFill style={{ opacity: 1 - card }}>
          <Shake hits={[no]} power={8}>
            <Cam
              w={1920}
              h={1080 + BAR_H}
              keys={[
                [0, 960, 572, 0.84],
                [press - 8, 960, 572, 0.86],
                [forge + 4, 720, BAR_H + 300, 1.4],
                [browser + 4, 760, y(F["li:0"]) + 40, 1.4],
                [key, 760, y(F["li:1"]), 1.4],
                [signs + 4, 760, y(F["li:2"]), 1.4],
                [chain + 4, 760, y(F["li:3"]), 1.4],
                [contract + 4, 760, y(F["li:5"]) - 20, 1.4],
                [perfect, 760, y(F["li:5"]) - 10, 1.46],
              ]}
            >
              <Browser name={name}>
                <Cursor path={[[press - 6, 1200, 700], [forge, btn.x + btn.w / 2 - 6, btn.y + btn.h / 2 - 4], [browser, 1120, btn.y - 40]]} clicks={[click]} />
                <Ring box={F["li:1"]} at={key - 2} out={signs} color={ink.gold} pad={4} />
                <Note x={980} y={F["li:1"].y + 30} at={key} width={330} size={27}>a key nobody has seen before</Note>
                <Ring box={F["li:2"]} at={signs} out={chain} color={ink.gold} pad={4} />
                <Note x={980} y={F["li:2"].y + 30} at={signs + 4} width={330} size={27}>the exact words the owner would sign</Note>
                <Ring box={F["li:3"]} at={genuine - 2} color={ink.patina} pad={4} />
                <Note x={980} y={F["li:3"].y + 30} at={genuine} width={330} size={27} color={ink.patinaPale}>pqcVerify: genuine</Note>
                <Ring box={F["li:5"]} at={no - 4} color="#d4524f" pad={4} />
                <Note x={980} y={F["li:5"].y + 40} at={no} width={330} size={27} color="#f0a3a3">Title Deed: refused. Not the owner's key.</Note>
              </Browser>
            </Cam>
          </Shake>
          <div style={{ position: "absolute", right: 70, bottom: 130, padding: "12px 22px", borderRadius: 12, background: "rgba(26,18,11,.9)", border: `1px solid ${ink.kansa2}`, ...rise(frame, cue(shot, "No") - 4) }}>
            <Label color={ink.gold} size={17}>No wallet · nothing sent</Label>
            <div style={{ fontFamily: fonts.mono, fontSize: 20, color: ink.onKansa, marginTop: 4 }}>title-deed.vercel.app → Try it</div>
          </div>
        </AbsoluteFill>
      )}
      {card > 0 && (
        <AbsoluteFill style={{ opacity: card }}>
          <Night glow="30% 45%" />
          <div style={{ position: "absolute", left: 130, top: 250, fontFamily: fonts.display, fontSize: 96, lineHeight: 1.1, color: ink.onKansa, width: 1100 }}>
            <Engrave at={perfect - 2} text="A perfect signature" per={0.9} />
            <br />
            <Engrave at={perfect + 14} text="from the wrong hand" per={0.9} />
            <br />
            <span style={{ color: "#e7898a" }}>
              <Engrave at={perfect + 34} text="is still the wrong hand." per={0.9} />
            </span>
          </div>
          <div style={{ position: "absolute", left: 1340, top: 330, display: "flex", flexDirection: "column", gap: 26 }}>
            <div style={{ ...rise(frame, perfect + 6), padding: "18px 24px", borderRadius: 12, background: ink.patinaNight, border: `1px solid ${ink.patina}` }}>
              <Label color={ink.patinaPale} size={16}>pqcVerify, your key</Label>
              <div style={{ fontFamily: fonts.mono, fontSize: 30, color: ink.patinaPale, marginTop: 6 }}>genuine</div>
            </div>
            <div style={{ ...rise(frame, perfect + 26), padding: "18px 24px", borderRadius: 12, background: "rgba(58,16,18,.85)", border: `1px solid ${ink.lac}` }}>
              <Label color="#f0a3a3" size={16}>TitleDeed.buy, owner's key</Label>
              <div style={{ fontFamily: fonts.mono, fontSize: 30, color: "#f0a3a3", marginTop: 6 }}>BadPqcSignature()</div>
            </div>
          </div>
        </AbsoluteFill>
      )}
      <Sfx at={4} src="whoosh" volume={0.3} />
      <Sfx at={click} src="click" volume={0.8} />
      <Sfx at={browser} src="tick" volume={0.4} />
      <Sfx at={key - 2} src="bytes" volume={0.3} />
      <Sfx at={signs} src="tick" volume={0.45} />
      <Sfx at={genuine - 2} src="chime" volume={0.4} />
      <Sfx at={no - 4} src="stamp" volume={0.9} />
      <Sfx at={perfect - 6} src="low" volume={0.4} />
    </AbsoluteFill>
  );
}
