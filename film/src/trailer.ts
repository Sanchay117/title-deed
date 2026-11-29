import { FPS, layout, type Plan, type Shot, type Take, type Word } from "./timeline.ts";

// The trailer: about fifty seconds cut from the film, for X. Each cut is a run of one scene's
// narration, from one word to another; the picture, the voice and the scene's own sounds come
// with it. Each cut lands its first word on the trailer score's beat, so both the film
// (src/Trailer.tsx) and the score (scripts/sfx.ts) read their timing from here.

export const BPM = 96;
export const BEAT = 60 / BPM;
/** Frames of the poster the trailer opens on, so its first frame says what it is: two beats. */
export const INTRO = Math.round(2 * BEAT * FPS);

/** The score's sections, in order. */
export type Act = "intro" | "rome" | "deed" | "proof" | "threat" | "attack" | "close";

interface CutSpec {
  shot: string;
  /** First word of the cut, and which one when the word comes more than once in the line. */
  from: [string, number?];
  /** Last word of the cut; left out, the cut runs to the end of the scene. */
  to?: [string, number?];
  act: Act;
  /** A boom and a flash as the cut comes in. */
  hit?: boolean;
  /** Seconds of picture before the first word. */
  pre?: number;
  /** Beats of held picture and music before this cut, for a breath. */
  rest?: number;
}

export const CUTS: CutSpec[] = [
  { shot: "open", from: ["I'm"], to: ["land"], act: "intro", pre: 0.9 },
  { shot: "hook", from: ["my"], to: ["me", 1], act: "intro" },
  { shot: "plates", from: ["Two"], to: ["scales"], act: "rome", hit: true, rest: 1 },
  { shot: "plates", from: ["Land", 1], to: ["act"], act: "rome" },
  { shot: "ring", from: ["Title"], to: ["seal"], act: "deed", hit: true },
  { shot: "ring", from: ["One", 1], to: ["all"], act: "deed" },
  { shot: "twice", from: ["Refused"], to: ["moved"], act: "proof", hit: true, rest: 1 },
  { shot: "keys", from: ["Land"], to: ["too"], act: "threat" },
  { shot: "attacks", from: ["Steal"], to: ["refusals"], act: "attack", hit: true },
  { shot: "close", from: ["Keys"], act: "close", hit: true },
];

const PRE = 0.3;
const POST = 0.35;

export interface Cut {
  shot: Shot;
  act: Act;
  hit: boolean;
  /** Trailer frame where the cut comes in. */
  at: number;
  /** Frames of picture; runs on to the next cut. */
  frames: number;
  /** Scene frame shown first. */
  src: number;
  /** Frames of voice, from the cut's start. */
  voiced: number;
  /** Trailer frame where the first word starts. */
  first: number;
  /** Beats of breath before the cut, where the score stops. */
  rest: number;
  /** The words in the cut, timed from the start of the take, as the captions show them. */
  words: Word[];
}

export interface TrailerPlan {
  plan: Plan;
  cuts: Cut[];
  /** Trailer frame where the closing bell strikes. */
  bell: number;
  total: number;
}

const bare = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "");

function find(shot: Shot, [word, nth = 0]: [string, number?]): number {
  const words = shot.take!.words;
  const hits = words.map((w, i) => (bare(w.text) === bare(word) ? i : -1)).filter((i) => i >= 0);
  if (hits[nth] === undefined) throw new Error(`"${word}" (${nth}) is not in the ${shot.id} narration`);
  return hits[nth];
}

export function trailerLayout(lines: Record<string, Take>): TrailerPlan {
  const plan = layout(lines);
  const half = (BEAT / 2) * FPS;
  const cuts: Cut[] = [];
  let end = INTRO;
  for (const spec of CUTS) {
    const shot = plan.shots.find((s) => s.id === spec.shot)!;
    const words = shot.take!.words;
    const i0 = find(shot, spec.from);
    const i1 = spec.to ? find(shot, spec.to) : words.length - 1;
    const src = Math.max(0, shot.voiceAt + Math.round((words[i0].start - (spec.pre ?? PRE)) * FPS));
    // Stop short of the next word, so none of it is heard.
    const next = words[i1 + 1];
    const stop = spec.to ? Math.min(words[i1].end + POST, next ? next.start - 0.06 : Infinity) : Infinity;
    const srcEnd = Math.min(shot.frames, spec.to ? shot.voiceAt + Math.round(stop * FPS) : shot.frames);
    const lead = shot.voiceAt + words[i0].start * FPS - src;
    // The first word on the next half beat that leaves room for the lead-in.
    const first = Math.round(Math.ceil((end + lead + (spec.rest ?? 0) * BEAT * FPS) / half - 1e-6) * half);
    const at = Math.round(first - lead);
    const win = words.slice(i0, i1 + 1).map((w) => ({ ...w }));
    win[0].text = win[0].text[0].toUpperCase() + win[0].text.slice(1);
    cuts.push({ shot, act: spec.act, hit: !!spec.hit, at, frames: srcEnd - src, src, voiced: srcEnd - src, first, rest: spec.rest ?? 0, words: win });
    end = at + (srcEnd - src);
  }
  // Each cut's picture runs on until the next comes in.
  cuts.forEach((c, i) => {
    if (cuts[i + 1]) c.frames = cuts[i + 1].at - c.at;
  });
  const last = cuts.at(-1)!;
  const bell = last.at + (plan.bell - last.shot.from) - last.src;
  return { plan, cuts, bell, total: last.at + last.frames };
}
