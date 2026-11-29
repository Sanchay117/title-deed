import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { cue, type SceneProps } from "../plan.ts";
import { ink } from "../theme.ts";
import { clamp, easeOut, Sfx } from "../ui/kit.tsx";
import { BAR_H, Browser, Cam, Night, Ring } from "../ui/parts.tsx";

/** "Here's why. My owner bought me through Title Deed, where land moves only with the money."
 *  The live site, then the camera walks into its headline. */
export function Site({ shot }: SceneProps) {
  const frame = useCurrentFrame();
  const where = cue(shot, "where");
  const money = cue(shot, "money");
  const under = interpolate(frame, [money - 2, money + 12], [0, 1], { ...clamp, easing: easeOut });
  // The headline in the screenshot: x 380 to 1085, y 192 to 469 (CSS pixels); "money." on its last line.
  return (
    <AbsoluteFill>
      <Night glow="50% 40%" />
      <Cam
        w={1920}
        h={1080 + BAR_H}
        keys={[
          [0, 960, 568, 0.84],
          [where - 4, 960, 568, 0.88],
          [money + 10, 700, BAR_H + 360, 1.42],
          [shot.frames, 690, BAR_H + 365, 1.48],
        ]}
      >
        <Browser name="hero">
          <Ring box={{ x: 341, y: 20, w: 160, h: 38 }} at={cue(shot, "Title") - 2} out={where + 6} color={ink.gold} pad={10} radius={24} />
          <svg style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, overflow: "visible" }}>
            <path d="M388 478 C 470 486, 600 470, 712 480" fill="none" stroke={ink.tamra} strokeWidth={9} strokeLinecap="round" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - under} />
          </svg>
        </Browser>
      </Cam>
      <Sfx at={0} src="whoosh" volume={0.3} />
      <Sfx at={money - 2} src="pen" volume={0.45} />
    </AbsoluteFill>
  );
}
