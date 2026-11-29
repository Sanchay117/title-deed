import { staticFile } from "remotion";
import { SCRIPT } from "./script.ts";

export const FPS = 30;
/** Frames by which each scene comes in over the one before. */
export const OVERLAP = 12;
/** Frames the closing bell rings before the film ends. */
const RING = 120;

/** Shortest each scene may run, in seconds, so the picture has room even when the line is short. */
const MIN_SECONDS: Record<string, number> = { site: 6.8 };

export interface Word {
  text: string;
  start: number;
  end: number;
}
export interface Take {
  file: string;
  seconds: number;
  words: Word[];
}

export interface Shot {
  id: string;
  /** First frame of the scene in the film. */
  from: number;
  frames: number;
  /** Frame, relative to the scene, where the voice starts. */
  voiceAt: number;
  take?: Take;
  text: string;
}

export interface SceneProps {
  shot: Shot;
  plan: Plan;
}

export interface Voice {
  id: string;
  from: number;
  frames: number;
  file: string;
}

export interface Plan {
  shots: Shot[];
  voices: Voice[];
  /** Film frame where the closing bell strikes. */
  bell: number;
  total: number;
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

export async function makePlan(): Promise<Plan> {
  const manifest = await load<{ voice: string; lines: Record<string, Take> }>("vo/manifest.json");
  if (!manifest) throw new Error("Run npm run voice first.");

  const shots: Shot[] = [];
  const voices: Voice[] = [];
  let at = 0;
  for (const line of SCRIPT) {
    const take = manifest.lines[line.id];
    if (!take) throw new Error(`no voice for ${line.id}: run npm run voice`);
    const lead = line.lead ?? 0.4;
    const tail = line.tail ?? 0.5;
    const overlap = shots.length ? OVERLAP : 0;
    const frames = Math.max(Math.round((MIN_SECONDS[line.id] ?? 0) * FPS), Math.round((lead + take.seconds + tail) * FPS) + overlap);
    const voiceAt = Math.round(lead * FPS) + overlap;
    shots.push({ id: line.id, from: at, frames, voiceAt, take, text: line.text });
    voices.push({ id: line.id, from: at + voiceAt, frames: Math.ceil(take.seconds * FPS) + 2, file: take.file });
    at += frames - OVERLAP;
  }
  // The film ends on one bronze bell, struck a beat after the last word, left to ring out.
  const last = shots[shots.length - 1];
  const bell = last.from + voiceEnd(last) + 14;
  last.frames = Math.max(last.frames, bell - last.from + RING);
  return { shots, voices, bell, total: last.from + last.frames };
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

/** Frame, relative to the scene, at which the voice finishes the line. */
export function voiceEnd(shot: Shot): number {
  return shot.voiceAt + Math.round((shot.take?.seconds ?? 0) * FPS);
}
