import { staticFile } from "remotion";
import { FPS, layout, type Plan, type Shot, type Take } from "./timeline.ts";

export * from "./timeline.ts";

export interface SceneProps {
  shot: Shot;
  plan: Plan;
}

async function load<T>(path: string): Promise<T | undefined> {
  try {
    const res = await fetch(staticFile(path));
    return res.ok ? ((await res.json()) as T) : undefined;
  } catch {
    return undefined;
  }
}

const bare = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "");

/** The narration's takes, as voiced. */
export async function loadLines(): Promise<Record<string, Take>> {
  const manifest = await load<{ voice: string; lines: Record<string, Take> }>("vo/manifest.json");
  if (!manifest) throw new Error("Run npm run voice first.");
  return manifest.lines;
}

export async function makePlan(): Promise<Plan> {
  return layout(await loadLines());
}

/** Frame, relative to the scene, at which the voice starts the `nth` word beginning with `word`. */
export function cue(shot: Shot, word: string, nth = 0): number {
  const hits = shot.take?.words.filter((w) => bare(w.text).startsWith(bare(word))) ?? [];
  const hit = hits[nth];
  if (!hit) throw new Error(`"${word}" is not in the ${shot.id} narration`);
  return shot.voiceAt + Math.round(hit.start * FPS);
}

/** Frame, relative to the scene, at which the voice finishes the `nth` word beginning with `word`. */
export function cueEnd(shot: Shot, word: string, nth = 0): number {
  const hits = shot.take?.words.filter((w) => bare(w.text).startsWith(bare(word))) ?? [];
  const hit = hits[nth];
  if (!hit) throw new Error(`"${word}" is not in the ${shot.id} narration`);
  return shot.voiceAt + Math.round(hit.end * FPS);
}
