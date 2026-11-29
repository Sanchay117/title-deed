import type { ReactNode } from "react";
import { AbsoluteFill, Audio, interpolate, Sequence, staticFile, useCurrentFrame } from "remotion";
import { SCENES } from "./Film.tsx";
import { Thumbnail } from "./Stills.tsx";
import { ink } from "./theme.ts";
import type { Cut, TrailerPlan } from "./trailer.ts";
import { Captions } from "./ui/Captions.tsx";
import { clamp, easeOut, Grain, SfxWindow } from "./ui/kit.tsx";

export interface TrailerProps extends Record<string, unknown> {
  trailer?: TrailerPlan;
}

/** A hit: the picture lands a touch large and settles, under a flash of hot bronze. */
function Punch({ on, children }: { on: boolean; children: ReactNode }) {
  const frame = useCurrentFrame();
  const scale = on ? interpolate(frame, [0, 10], [1.04, 1], { ...clamp, easing: easeOut }) : 1;
  const flash = on ? interpolate(frame, [0, 8], [0.5, 0], clamp) : 0;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ transform: `scale(${scale})` }}>{children}</AbsoluteFill>
      {flash > 0 && <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 50%, ${ink.gold}, ${ink.tamra})`, opacity: flash, mixBlendMode: "screen", zIndex: 80 }} />}
    </AbsoluteFill>
  );
}

/** One cut: a few seconds of a scene, its voice, and its own sounds, nothing from either side. */
function Shot({ cut, trailer }: { cut: Cut; trailer: TrailerPlan }) {
  const Scene = SCENES[cut.shot.id];
  const shot = { ...cut.shot, take: { ...cut.shot.take!, words: cut.words } };
  const offset = Math.max(0, cut.shot.voiceAt - cut.src);
  const trim = Math.max(0, cut.src - cut.shot.voiceAt);
  const heard = cut.voiced - offset;
  return (
    <>
      <Punch on={cut.hit}>
        <SfxWindow.Provider value={[cut.src, cut.src + cut.voiced]}>
          <Sequence from={-cut.src} name="scene">
            <Scene shot={cut.shot} plan={trailer.plan} />
            <Captions shot={shot} />
          </Sequence>
        </SfxWindow.Provider>
      </Punch>
      <Sequence from={offset} durationInFrames={heard} name="voice" layout="none">
        <Audio src={staticFile(cut.shot.take!.file)} trimBefore={trim} volume={(f) => interpolate(f, [0, 2, heard - 4, heard], [0, 1, 1, 0], clamp)} />
      </Sequence>
    </>
  );
}

/** The thumbnail, pushed in slowly. */
function Poster() {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ transform: `scale(${interpolate(frame, [0, 40], [1, 1.03], clamp)})` }}>
      <Thumbnail />
    </AbsoluteFill>
  );
}

export function Trailer({ trailer }: TrailerProps) {
  if (!trailer) return null;
  const { cuts, bell, total } = trailer;
  // The score drops under the voice and comes up between lines.
  const under = cuts.map((c) => [c.first - 4, c.at + c.voiced + 2] as const);
  const level = (f: number) => {
    const duck = Math.max(0, ...under.map(([a, b]) => Math.min(interpolate(f, [a - 6, a], [0, 1], clamp), interpolate(f, [b, b + 8], [1, 0], clamp))));
    const out = interpolate(f, [bell, bell + 90], [1, 0], clamp);
    return (0.5 - 0.24 * duck) * out;
  };
  return (
    <AbsoluteFill style={{ background: ink.night }}>
      {/* the poster, landing on a hit: the first frame is the promise */}
      <Sequence from={0} durationInFrames={cuts[0].at} name="poster">
        <Poster />
      </Sequence>
      {cuts.map((cut, i) => (
        <Sequence key={i} from={cut.at} durationInFrames={cut.frames} name={`${i + 1} ${cut.shot.id}`}>
          <Shot cut={cut} trailer={trailer} />
        </Sequence>
      ))}
      <Grain />
      <Sequence from={0} durationInFrames={bell + 90} name="score">
        <Audio src={staticFile("sfx/trailer-bed.wav")} volume={(f) => level(f)} />
      </Sequence>
      {/* the poster's boom is let go before the first word, so its tail doesn't cover "plot" */}
      {[{ at: 0, first: cuts[0].first }, ...cuts.filter((c) => c.hit).map((c) => ({ at: c.at, first: 0 }))].map((c, i) => (
          <Sequence key={`hit${i}`} from={c.at} durationInFrames={150} name="hit" layout="none">
            <Audio src={staticFile("sfx/hit.wav")} volume={(f) => (c.first ? 0.55 * interpolate(f, [c.first - 24, c.first - 4], [1, 0], clamp) : 0.55)} />
          </Sequence>
        ))}
      <Sequence from={bell} durationInFrames={total - bell} name="last bell">
        <Audio src={staticFile("sfx/end.wav")} volume={(f) => 0.5 * interpolate(total - bell - f, [0, 24], [0, 1], clamp)} />
      </Sequence>
    </AbsoluteFill>
  );
}
