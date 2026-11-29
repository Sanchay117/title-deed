import { AbsoluteFill, useCurrentFrame } from "remotion";
import { cue, type SceneProps } from "../plan.ts";
import { fonts, ink } from "../theme.ts";
import { Drums, Label, ramp, rise, Sfx, Shake, Slam } from "../ui/kit.tsx";
import { Night, Stamp } from "../ui/parts.tsx";

/** The seven attempts from the run on 29 Nov 2026 (README, "An attacker holds buyer A's classical key"). */
const TRIES: [string, string, "Steal" | "Forge" | "Swap"][] = [
  ["Send A's QOR to the attacker", "the chain: hybrid PQC signature required", "Steal"],
  ["Open a payment window on A's account", "the chain: hybrid PQC signature required", "Steal"],
  ["Spend from A's account on the EVM lane", "the chain: A's window allows only Title Deed, once", "Steal"],
  ["Sell A's plot with a forged offer", "the contract: BadPqcSignature()", "Forge"],
  ["Reuse the seller's old offer to buyer B", "the contract: TitleAlreadyMoved(0, 1)", "Forge"],
  ["Replace A's post-quantum key", "the chain: needs the hybrid signature", "Swap"],
  ["Put a second title for the plot on the register", "the contract: BadPqcSignature()", "Swap"],
];

/** "We handed an attacker buyer A's classical key, and let them try everything. Steal the money.
 *  Forge an offer. Swap the key. Seven attempts. Seven refusals." */
export function Attacks({ shot }: SceneProps) {
  const frame = useCurrentFrame();
  const groups = { Steal: cue(shot, "Steal"), Forge: cue(shot, "Forge"), Swap: cue(shot, "Swap") };
  const seen: Record<string, number> = {};
  const times = TRIES.map(([, , g]) => {
    const k = (seen[g] = (seen[g] ?? -1) + 1);
    return groups[g] - 8 + k * 7;
  });
  const stamps = times.map((t) => t + 9);
  const seven = cue(shot, "Seven");
  const refusals = cue(shot, "Seven", 1);
  return (
    <AbsoluteFill>
      <Night glow="80% 20%" />
      <Shake hits={stamps} power={4}>
        <div style={{ position: "absolute", left: 120, top: 84 }}>
          <Label color={ink.gold} size={19} style={rise(frame, 2)}>Recorded on qorechain-diana · 29 Nov 2026</Label>
          <div style={{ ...rise(frame, 8), marginTop: 10, fontFamily: fonts.display, fontSize: 56, color: ink.onKansa, lineHeight: 1.05 }}>
            An attacker holds buyer A's <span style={{ color: ink.gold }}>classical key</span>.
          </div>
        </div>
        {TRIES.map(([what, why], i) => {
          const at = times[i];
          const p = ramp(frame, at, 12);
          return (
            <div key={i} style={{ position: "absolute", left: 120, top: 250 + i * 92, width: 1300, height: 80, display: "flex", alignItems: "center", gap: 28, opacity: p, transform: `translateX(${(1 - p) * -40}px)`, borderBottom: "1px solid rgba(226,192,138,.14)" }}>
              <div style={{ width: 44, fontFamily: fonts.mono, fontSize: 22, color: ink.dimOnKansa }}>0{i + 1}</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontFamily: fonts.text, fontWeight: 600, fontSize: 32, color: ink.onKansa, lineHeight: 1.1 }}>{what}</div>
                <div style={{ fontFamily: fonts.mono, fontSize: 18, color: ink.dimOnKansa, marginTop: 4 }}>{why}</div>
              </div>
              <div style={{ width: 240, display: "flex", justifyContent: "center" }}>
                <Slam at={stamps[i]} rotate={-6} from={1.9}>
                  <Stamp word="Refused" color="#d4524f" size={44} />
                </Slam>
              </div>
            </div>
          );
        })}
        <div style={{ position: "absolute", left: 1500, top: 330, width: 320, textAlign: "center", opacity: ramp(frame, seven - 6, 12) }}>
          <div style={{ fontFamily: fonts.display, fontSize: 220, lineHeight: 1, color: ink.gold }}>
            <Drums at={seven - 4} value="7" dur={10} />
          </div>
          <div style={{ fontFamily: fonts.display, fontSize: 56, color: ink.onKansa, marginTop: -10 }}>of 7</div>
          <div style={{ ...rise(frame, refusals), marginTop: 18, fontFamily: fonts.text, fontWeight: 600, fontSize: 32, color: "#e7898a" }}>refused</div>
        </div>
      </Shake>
      {stamps.map((s, i) => (
        <Sfx key={i} at={s} src="stamp" volume={0.55} />
      ))}
      <Sfx at={refusals} src="low" volume={0.45} />
    </AbsoluteFill>
  );
}
