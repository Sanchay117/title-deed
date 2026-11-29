// Renders review stills of the film: for each scene, frames at the given fractions of its length,
// or any absolute frames, to out/stills/<scene>-<frame>.jpg at half size. One bundle for all.
//
//   node scripts/stills.ts                  every scene at 0.25, 0.6 and 0.92
//   node scripts/stills.ts ring,forge .5    some scenes at some fractions
//   node scripts/stills.ts @1234,@2000      absolute frames

import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import type { Plan } from "../src/plan.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "out", "stills");
mkdirSync(outDir, { recursive: true });
const CHROME = process.env.REMOTION_CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const which = process.argv[2]?.split(",");
const fractions = (process.argv[3] ?? "0.25,0.6,0.92").split(",").map(Number);

const serveUrl = await bundle({ entryPoint: join(root, "src", "index.ts"), publicDir: join(root, "public") });
const comp = await selectComposition({ serveUrl, id: "TitleDeed", browserExecutable: CHROME, chromeMode: "chrome-for-testing" });
const plan = (comp.props as { plan: Plan }).plan;
console.log(`total ${comp.durationInFrames} frames (${(comp.durationInFrames / 30).toFixed(1)} s)`);
for (const s of plan.shots) console.log(`${s.id.padEnd(8)} from ${String(s.from).padStart(5)}  frames ${String(s.frames).padStart(4)}  voice at ${s.voiceAt}`);

const jobs: [string, number][] = [];
for (const s of plan.shots) {
  if (which && !which.includes(s.id)) continue;
  for (const f of fractions) jobs.push([s.id, s.from + Math.round(s.frames * f)]);
}
for (const w of which ?? []) if (w.startsWith("@")) jobs.push(["at", Number(w.slice(1))]);

for (const [id, frame] of jobs) {
  const output = join(outDir, `${id}-${frame}.jpg`);
  await renderStill({ composition: comp, serveUrl, frame, output, imageFormat: "jpeg", jpegQuality: 80, scale: 0.5, browserExecutable: CHROME, chromeMode: "chrome-for-testing", inputProps: comp.props });
  console.log(output);
}
