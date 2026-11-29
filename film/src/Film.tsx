import type { ComponentType, ReactNode } from "react";
import { AbsoluteFill, Audio, interpolate, Sequence, staticFile, useCurrentFrame } from "remotion";
import { OVERLAP, type Plan, type SceneProps, type Shot } from "./plan.ts";
import { Attacks } from "./scenes/Attacks.tsx";
import { Close } from "./scenes/Close.tsx";
import { Count } from "./scenes/Count.tsx";
import { Forge } from "./scenes/Forge.tsx";
import { Gap } from "./scenes/Gap.tsx";
import { Hook } from "./scenes/Hook.tsx";
import { Keys } from "./scenes/Keys.tsx";
import { Open } from "./scenes/Open.tsx";
import { Plates } from "./scenes/Plates.tsx";
import { Ring } from "./scenes/Ring.tsx";
import { Sale, Twice } from "./scenes/Sale.tsx";
import { Site } from "./scenes/Site.tsx";
import { ink } from "./theme.ts";
import { Captions } from "./ui/Captions.tsx";
import { clamp, easeInOut, Grain } from "./ui/kit.tsx";

export interface FilmProps extends Record<string, unknown> {
  captions: boolean;
  music: boolean;
  plan?: Plan;
}

export const SCENES: Record<string, ComponentType<SceneProps>> = {
  open: Open,
  hook: Hook,
  site: Site,
  gap: Gap,
  count: Count,
  plates: Plates,
  ring: Ring,
  sale: Sale,
  twice: Twice,
  keys: Keys,
  attacks: Attacks,
  forge: Forge,
  close: Close,
};

/** Each scene comes in over the last like a copper sheet sliding across: a wipe with a hot edge. */
function Transition({ children, shot, plan }: { children: ReactNode; shot: Shot; plan: Plan }) {
  const frame = useCurrentFrame();
  const i = plan.shots.indexOf(shot);
  const prev = plan.shots[i - 1];
  const comesIn = prev && prev.from + prev.frames > shot.from;
  const p = comesIn ? interpolate(frame, [0, OVERLAP], [0, 1], { ...clamp, easing: easeInOut }) : 1;
  const edge = (1 - p) * 100;
  return (
    <AbsoluteFill style={{ isolation: "isolate" }}>
      <AbsoluteFill style={{ clipPath: p < 1 ? `inset(0 0 0 ${edge}%)` : undefined }}>{children}</AbsoluteFill>
      {p > 0 && p < 1 && <div style={{ position: "absolute", top: 0, bottom: 0, left: `calc(${edge}% - 3px)`, width: 6, background: ink.gold, boxShadow: `0 0 34px 8px ${ink.tamra}aa`, zIndex: 70 }} />}
    </AbsoluteFill>
  );
}

export function Film({ captions, music, plan }: FilmProps) {
  if (!plan) return null;
  return (
    <AbsoluteFill style={{ background: ink.night }}>
      {plan.shots.map((shot) => {
        const Scene = SCENES[shot.id];
        return (
          <Sequence key={shot.id} from={shot.from} durationInFrames={shot.frames} name={shot.id}>
            <Transition shot={shot} plan={plan}>
              <Scene shot={shot} plan={plan} />
            </Transition>
            {captions && <Captions shot={shot} />}
          </Sequence>
        );
      })}
      <Grain />
      {plan.voices.map((voice) => (
        <Sequence key={voice.id} from={voice.from} durationInFrames={voice.frames} name={`vo ${voice.id}`}>
          <Audio src={staticFile(voice.file)} />
        </Sequence>
      ))}
      {music && <Score plan={plan} />}
    </AbsoluteFill>
  );
}

/** The lyre and strings under the whole film, low under the voice, lifting at the end, then one bell. */
function Score({ plan }: { plan: Plan }) {
  const close = plan.shots.at(-1)!;
  const stop = plan.bell + 90;
  const level = (frame: number) => {
    const open = interpolate(frame, [0, 40], [0, 1], clamp);
    const swell = interpolate(frame, [close.from + close.voiceAt + 90, close.from + close.voiceAt + 150], [0, 1], clamp);
    const out = interpolate(frame, [plan.bell, stop], [1, 0], clamp);
    return 0.2 * open * (1 + 0.5 * swell) * out;
  };
  return (
    <>
      <Sequence from={0} durationInFrames={stop} name="score">
        <Audio src={staticFile("sfx/bed.wav")} volume={(f) => level(f)} />
      </Sequence>
      <Sequence from={plan.bell} durationInFrames={plan.total - plan.bell} name="last bell">
        <Audio src={staticFile("sfx/end.wav")} volume={(f) => 0.5 * interpolate(plan.total - plan.bell - f, [0, 24], [0, 1], clamp)} />
      </Sequence>
    </>
  );
}
