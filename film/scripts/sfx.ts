// Synthesizes the film's sound in code (no samples, no licences): public/sfx/*.wav
//
// The score is a lyre (plucked strings, Karplus-Strong) over low bowed strings in D minor, in
// a hall. It reads the narration's timing, so each section turns with its scene: quiet at the
// start, arpeggios for Rome, a pulse under the real sale, a frame drum under the attacks, and a
// D major chord on the last line, held under one bronze bell. The rest are the film's objects:
// stamps, wax seals, wooden tablets, a cord, bronze on a scale, coins, a pen on paper. The
// trailer gets its own score at the end of the file: the same instruments at 96 BPM, with drums,
// a hit on each act and a beat of silence before the hardest lines.
//
//   node scripts/sfx.ts        (after npm run voice)

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { FPS, layout } from "../src/timeline.ts";
import { BEAT, trailerLayout, type Act } from "../src/trailer.ts";

const SR = 48000;
const out = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "sfx");
mkdirSync(out, { recursive: true });

// Deterministic noise, so the sounds are the same on every run.
let seed = 0x2b1e17;
const noise = () => {
  seed ^= seed << 13;
  seed ^= seed >>> 17;
  seed ^= seed << 5;
  return ((seed >>> 0) / 0xffffffff) * 2 - 1;
};

const buf = (seconds: number) => new Float32Array(Math.ceil(seconds * SR));
const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);
const at = (s: number) => Math.round(s * SR);

function wav(name: string, data: Float32Array, peak = 0.89) {
  let max = 0;
  for (const v of data) max = Math.max(max, Math.abs(v));
  const gain = max > 0 ? peak / max : 1;
  const pcm = Buffer.alloc(44 + data.length * 2);
  pcm.write("RIFF", 0);
  pcm.writeUInt32LE(36 + data.length * 2, 4);
  pcm.write("WAVEfmt ", 8);
  pcm.writeUInt32LE(16, 16);
  pcm.writeUInt16LE(1, 20);
  pcm.writeUInt16LE(1, 22);
  pcm.writeUInt32LE(SR, 24);
  pcm.writeUInt32LE(SR * 2, 28);
  pcm.writeUInt16LE(2, 32);
  pcm.writeUInt16LE(16, 34);
  pcm.write("data", 36);
  pcm.writeUInt32LE(data.length * 2, 40);
  data.forEach((v, i) => pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v * gain)) * 32767), 44 + i * 2));
  writeFileSync(join(out, `${name}.wav`), pcm);
  console.log(`${name}.wav  ${(data.length / SR).toFixed(2)}s`);
}

/** One-pole low-pass, in place. */
function lowpass(x: Float32Array, hz: number) {
  const a = Math.exp((-2 * Math.PI * hz) / SR);
  let y = 0;
  for (let i = 0; i < x.length; i++) x[i] = y = (1 - a) * x[i] + a * y;
  return x;
}
function highpass(x: Float32Array, hz: number) {
  const lp = lowpass(Float32Array.from(x), hz);
  for (let i = 0; i < x.length; i++) x[i] -= lp[i];
  return x;
}
/** A band of noise-like signal: high-pass then low-pass. */
function band(x: Float32Array, lo: number, hi: number) {
  return lowpass(highpass(x, lo), hi);
}
/** A room: a few damped feedback delays. */
function room(x: Float32Array, mix = 0.18, size = 1) {
  const taps = [0.029, 0.043, 0.061, 0.079, 0.107, 0.131].map((s) => Math.round(s * size * SR));
  const y = Float32Array.from(x);
  for (const d of taps) {
    let z = 0;
    for (let i = d; i < y.length; i++) {
      z = 0.74 * z + 0.26 * y[i - d];
      y[i] += z * 0.28 * mix * 4;
    }
  }
  for (let i = 0; i < x.length; i++) x[i] = x[i] * (1 - mix) + y[i] * mix;
  return x;
}
/** Inharmonic partials [hz, gain, decay seconds], added into `into` from `start`. */
function partials(into: Float32Array, start: number, list: [number, number, number][], attack = 0.002) {
  const s = at(start);
  for (const [hz, g, d] of list) {
    const n = Math.min(into.length - s, Math.round(d * 7 * SR));
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      into[s + i] += Math.sin(2 * Math.PI * hz * t) * g * Math.exp(-t / d) * Math.min(1, t / attack);
    }
  }
}
/** A falling thump: a sine whose pitch drops, for weight. */
function thump(into: Float32Array, start: number, from: number, to: number, decay: number, gain: number) {
  const s = at(start);
  let ph = 0;
  for (let i = 0; s + i < into.length && i < decay * 8 * SR; i++) {
    const t = i / SR;
    ph += (2 * Math.PI * (to + (from - to) * Math.exp(-t / 0.04))) / SR;
    into[s + i] += Math.sin(ph) * Math.exp(-t / decay) * gain * Math.min(1, t / 0.001);
  }
}
/** A burst of noise with an exponential tail. */
function burst(into: Float32Array, start: number, decay: number, gain: number) {
  const s = at(start);
  for (let i = 0; s + i < into.length && i < decay * 8 * SR; i++) into[s + i] += noise() * Math.exp(-i / SR / decay) * gain;
}
/** A clock's tick: a small wooden click. */
function clock(into: Float32Array, start: number, gain: number, hz = 2100) {
  const s = at(start);
  for (let i = 0; i < 0.04 * SR && s + i < into.length; i++) {
    const t = i / SR;
    into[s + i] += (noise() * Math.exp(-t / 0.0016) * 0.6 + Math.sin(2 * Math.PI * hz * t) * Math.exp(-t / 0.007) * 0.8 + Math.sin(2 * Math.PI * hz * 0.47 * t) * Math.exp(-t / 0.012) * 0.4) * gain;
  }
}

/**
 * One tanpura string. Additive: each harmonic decays on its own, and a resonance sweeps up through
 * them as the string rings, which is what the jawari bridge does to the sound.
 */
function tanpura(hz: number, seconds: number, brightness = 1) {
  const x = buf(seconds);
  for (let k = 1; k * hz < 9000 && k <= 48; k++) {
    const f = k * hz * (1 + 0.00012 * k);
    const base = 1 / Math.pow(k, 0.85);
    const tau = 3.4 / (1 + 0.035 * k);
    let ph = Math.random() * 0; // fixed phase: deterministic
    for (let i = 0; i < x.length; i++) {
      const t = i / SR;
      const c = 2 + 26 * brightness * (1 - Math.exp(-t / 1.4));
      const w = 2.5 + 2.2 * t;
      const boost = 1 + 3.2 * Math.exp(-((k - c) * (k - c)) / (2 * w * w));
      ph += (2 * Math.PI * f) / SR;
      x[i] += Math.sin(ph) * base * boost * Math.exp(-t / tau) * Math.min(1, t / 0.006);
    }
  }
  // the release: no hard stop
  for (let i = 0; i < x.length; i++) x[i] *= Math.min(1, (x.length - i) / (0.8 * SR));
  return lowpass(x, 6500);
}

/** A kansa bowl: bell bronze partials, each paired with a slightly detuned twin so it beats. */
function kansa(into: Float32Array, start: number, hz: number, gain: number, long = 1) {
  const ratios: [number, number, number][] = [
    [1, 1, 3.6 * long],
    [2.32, 0.55, 2.4 * long],
    [4.25, 0.32, 1.4 * long],
    [6.63, 0.18, 0.9 * long],
    [9.38, 0.1, 0.5 * long],
  ];
  partials(
    into,
    start,
    ratios.flatMap(([r, g, d]) => [
      [hz * r, g * gain, d] as [number, number, number],
      [hz * r + 0.9 + r * 0.3, g * gain * 0.7, d] as [number, number, number],
    ]),
    0.003,
  );
  burst(into, start, 0.004, gain * 0.25);
}

// --- the objects ---

// Stamp: rubber and ink on paper, on a wooden table.
{
  const x = buf(0.9);
  thump(x, 0, 160, 52, 0.11, 1);
  const slap = buf(0.9);
  burst(slap, 0, 0.018, 0.9);
  band(slap, 300, 2600);
  for (let i = 0; i < x.length; i++) x[i] += slap[i];
  clock(x, 0.004, 0.4, 900);
  wav("stamp", room(x, 0.16), 0.85);
}
// Seal: a lac seal pressed home, heavier and softer than a stamp, with a little squelch.
{
  const x = buf(1.2);
  thump(x, 0, 120, 40, 0.18, 1);
  const sq = buf(1.2);
  for (let i = 0; i < 0.3 * SR; i++) sq[i] = noise() * Math.exp(-i / SR / 0.09) * 0.5;
  lowpass(sq, 900);
  for (let i = 0; i < x.length; i++) x[i] += sq[i];
  kansa(x, 0.01, 587.33, 0.12, 0.4);
  wav("seal", room(x, 0.2, 1.2), 0.85);
}
// Plate: a copper plate set down on a ring.
{
  const x = buf(1.4);
  partials(x, 0, [[412, 0.5, 0.35], [1108, 0.35, 0.22], [1893, 0.22, 0.14], [2911, 0.14, 0.08], [4120, 0.08, 0.05]]);
  thump(x, 0, 140, 70, 0.06, 0.5);
  burst(x, 0, 0.006, 0.3);
  wav("plate", room(x, 0.2), 0.6);
}
// Ring: a bronze ring drawn round, a low metal hum.
{
  const x = buf(2.2);
  partials(x, 0, [[208, 0.5, 0.9], [577, 0.3, 0.6], [1130, 0.15, 0.35]], 0.25);
  wav("ring", room(lowpass(x, 3000), 0.2), 0.45);
}
// Drop: the old seal falls away.
{
  const x = buf(1.2);
  let lp = 0;
  for (let i = 0; i < 0.35 * SR; i++) {
    const t = i / (0.35 * SR);
    const a = Math.exp((-2 * Math.PI * (2400 - 2000 * t)) / SR);
    lp = (1 - a) * noise() + a * lp;
    x[i] = lp * Math.sin(Math.PI * t) * 0.6;
  }
  thump(x, 0.38, 110, 60, 0.08, 0.6);
  partials(x, 0.38, [[640, 0.2, 0.18], [1510, 0.1, 0.1]]);
  wav("drop", room(x, 0.18), 0.5);
}
// Coin: two clinks of a small metal coin.
{
  const x = buf(1.0);
  partials(x, 0, [[2347, 0.5, 0.18], [3911, 0.35, 0.12], [5633, 0.25, 0.07], [7351, 0.12, 0.04]]);
  partials(x, 0.085, [[2391, 0.3, 0.14], [3990, 0.2, 0.09], [5702, 0.14, 0.05]]);
  burst(x, 0, 0.002, 0.3);
  wav("coin", room(x, 0.14), 0.4);
}
// Tick: a check passing.
{
  const x = buf(0.06);
  clock(x, 0, 1, 2600);
  wav("tick", highpass(x, 800), 0.38);
}
// Click: a mouse button.
{
  const x = buf(0.08);
  clock(x, 0, 1, 3400);
  clock(x, 0.035, 0.6, 2900);
  wav("click", highpass(x, 1200), 0.5);
}
// Pen: a nib drawing a long line on paper.
{
  const x = buf(1.1);
  for (let i = 0; i < x.length; i++) {
    const t = i / SR;
    const grain = 0.5 + 0.5 * Math.abs(noise());
    x[i] = noise() * grain * Math.sin(Math.PI * Math.min(1, t / 1.05)) * (0.7 + 0.3 * Math.sin(2 * Math.PI * 7 * t));
  }
  wav("pen", band(x, 1800, 6000), 0.18);
}
// Slide: paper slid across a table.
{
  const x = buf(0.6);
  for (let i = 0; i < x.length; i++) {
    const t = i / x.length;
    x[i] = noise() * Math.sin(Math.PI * t) ** 1.4;
  }
  wav("slide", band(x, 500, 3200), 0.32);
}
// Wind: a little air over open land, for time passing.
{
  const x = buf(3.4);
  for (let i = 0; i < x.length; i++) {
    const t = i / x.length;
    x[i] = noise() * Math.sin(Math.PI * t) ** 2 * (0.8 + 0.2 * Math.sin(2 * Math.PI * 0.7 * (i / SR)));
  }
  wav("wind", band(x, 150, 900), 0.3);
}
// Whoosh: noise through a rising band, for a camera move.
{
  const x = buf(0.7);
  let lp = 0;
  let lp2 = 0;
  for (let i = 0; i < x.length; i++) {
    const t = i / x.length;
    const hz = 300 + 2600 * t * t;
    const a = Math.exp((-2 * Math.PI * hz) / SR);
    lp = (1 - a) * noise() + a * lp;
    lp2 = (1 - a) * lp + a * lp2;
    x[i] = (lp - lp2) * Math.sin(Math.PI * t) ** 1.5 * 6;
  }
  wav("whoosh", x, 0.4);
}
// Low: a deep dhol-like boom, for a weight landing.
{
  const x = buf(2.2);
  thump(x, 0, 90, 46, 0.5, 1);
  burst(x, 0, 0.01, 0.15);
  wav("low", room(lowpass(x, 1200), 0.22, 1.3), 0.75);
}
// Drums: a counter rolling, ticks slowing to a stop.
{
  const x = buf(1.1);
  let t = 0;
  for (let k = 0; k < 16; k++) {
    clock(x, t, 0.6 - k * 0.02, 2200 + k * 40);
    t += 0.025 + k * k * 0.0012;
  }
  wav("drums", highpass(x, 600), 0.35);
}
// Lock: a heavy bolt.
{
  const x = buf(0.6);
  burst(x, 0, 0.004, 0.9);
  thump(x, 0, 230, 90, 0.09, 0.9);
  clock(x, 0.06, 1.2, 1700);
  wav("lock", room(lowpass(x, 5000), 0.12), 0.6);
}
// Crack: metal and stone giving way.
{
  const x = buf(1.2);
  for (const s of [0, 0.05, 0.09, 0.16, 0.2, 0.31]) burst(x, s, 0.006, 0.8);
  partials(x, 0, [[3120, 0.2, 0.3], [4870, 0.12, 0.2], [6610, 0.08, 0.12]]);
  thump(x, 0, 120, 60, 0.12, 0.5);
  wav("crack", room(highpass(x, 120), 0.15), 0.6);
}
// Bytes: a signature being written out, many small ticks rising.
{
  const x = buf(1.4);
  for (let k = 0; k < 56; k++) clock(x, k * 0.022, 0.25 + 0.2 * Math.abs(noise()), 1800 + k * 30);
  wav("bytes", highpass(x, 900), 0.28);
}
// Chime: a small high bell, for "genuine".
{
  const x = buf(2.4);
  kansa(x, 0, 1174.66, 0.6, 0.45);
  wav("chime", room(x, 0.2), 0.45);
}
// Bell: a kansa bowl, struck.
{
  const x = buf(4);
  kansa(x, 0, 587.33, 1, 0.7);
  wav("bell", room(x, 0.22, 1.2), 0.55);
}

// Clank: a lump of bronze struck on a bronze pan.
{
  const x = buf(2.2);
  partials(x, 0, [[523, 0.45, 0.7], [1271, 0.35, 0.45], [2214, 0.25, 0.28], [3337, 0.16, 0.16], [4705, 0.08, 0.09]]);
  partials(x, 0, [[527, 0.3, 0.7], [1279, 0.2, 0.45]]);
  thump(x, 0, 180, 80, 0.07, 0.7);
  burst(x, 0, 0.004, 0.5);
  wav("clank", room(x, 0.22, 1.1), 0.7);
}
// Wood: a wooden tablet set down, a dry knock.
{
  const x = buf(0.7);
  const knock = buf(0.7);
  burst(knock, 0, 0.012, 1);
  band(knock, 250, 1800);
  partials(x, 0, [[196, 0.6, 0.05], [431, 0.4, 0.035], [913, 0.2, 0.02]], 0.001);
  for (let i = 0; i < x.length; i++) x[i] += knock[i] * 0.8;
  wav("wood", room(x, 0.14), 0.6);
}
// Cord: linen pulled through a hole, a dry rasp that rises and stops.
{
  const x = buf(0.8);
  let lp = 0;
  for (let i = 0; i < 0.62 * SR; i++) {
    const t = i / (0.62 * SR);
    const hz = 500 + 1300 * t;
    const a = Math.exp((-2 * Math.PI * hz) / SR);
    lp = (1 - a) * noise() + a * lp;
    const grain = 0.55 + 0.45 * Math.abs(Math.sin(i / 37 + 3 * noise()));
    x[i] = lp * grain * Math.sin(Math.PI * Math.min(1, t * 1.05)) ** 0.8;
  }
  clock(x, 0.6, 0.5, 900);
  wav("cord", highpass(x, 300), 0.4);
}

// --- the score: a lyre and low strings in D minor, cut to the film's scenes ---

/** An RBJ biquad, in place. */
function biquad(x: Float32Array, type: "lowpass" | "bandpass" | "peak", hz: number, q = 0.707, db = 0) {
  const w = (2 * Math.PI * hz) / SR;
  const cw = Math.cos(w);
  const al = Math.sin(w) / (2 * q);
  const A = Math.pow(10, db / 40);
  let b0: number, b1: number, b2: number, a0: number, a1: number, a2: number;
  if (type === "lowpass") [b0, b1, b2, a0, a1, a2] = [(1 - cw) / 2, 1 - cw, (1 - cw) / 2, 1 + al, -2 * cw, 1 - al];
  else if (type === "bandpass") [b0, b1, b2, a0, a1, a2] = [al, 0, -al, 1 + al, -2 * cw, 1 - al];
  else [b0, b1, b2, a0, a1, a2] = [1 + al * A, -2 * cw, 1 - al * A, 1 + al / A, -2 * cw, 1 - al / A];
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const x0 = x[i];
    const y0 = (b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1;
    x1 = x0;
    y2 = y1;
    y1 = y0;
    x[i] = y0;
  }
  return x;
}

/** A hall: four damped feedback combs in parallel, then two all-passes (Schroeder). */
function hall(x: Float32Array, mix = 0.3, seconds = 2.4) {
  const wet = new Float32Array(x.length);
  for (const ms of [29.7, 37.1, 41.1, 43.7]) {
    const d = Math.round((ms / 1000) * SR);
    const g = Math.pow(10, (-3 * ms) / 1000 / seconds);
    const line = new Float32Array(d);
    let k = 0;
    let damp = 0;
    for (let i = 0; i < x.length; i++) {
      const out = line[k];
      damp = 0.62 * out + 0.38 * damp;
      line[k] = x[i] + g * damp;
      wet[i] += out * 0.25;
      k = (k + 1) % d;
    }
  }
  for (const [ms, g] of [[5, 0.7], [1.7, 0.7]] as const) {
    const d = Math.round((ms / 1000) * SR);
    const line = new Float32Array(d);
    let k = 0;
    for (let i = 0; i < wet.length; i++) {
      const v = line[k];
      const u = wet[i] + g * v;
      line[k] = u;
      wet[i] = v - g * u;
      k = (k + 1) % d;
    }
  }
  for (let i = 0; i < x.length; i++) x[i] = x[i] * (1 - mix) + wet[i] * mix * 1.6;
  return x;
}

/** A lyre string, plucked: Karplus-Strong with a softened, mid-string pluck. */
function pluck(hz: number, seconds: number, bright = 0.5, sustain = 0.997) {
  const x = buf(seconds);
  const S = 0.5 - 0.25 * bright;
  const n = Math.max(2, Math.round(SR / hz - S));
  const line = new Float32Array(n);
  let lp = 0;
  const soft = 0.18 + 0.6 * bright;
  for (let i = 0; i < n; i++) {
    lp += soft * (noise() - lp);
    line[i] = lp;
  }
  const pos = Math.round(n * 0.18);
  const raw = Float32Array.from(line);
  let mean = 0;
  for (let i = 0; i < n; i++) {
    line[i] = raw[i] - 0.7 * (i >= pos ? raw[i - pos] : 0);
    mean += line[i] / n;
  }
  for (let i = 0; i < n; i++) line[i] -= mean;
  let k = 0;
  for (let i = 0; i < x.length; i++) {
    const v = line[k];
    const next = line[(k + 1) % n];
    line[k] = sustain * ((1 - S) * v + S * next);
    x[i] = v;
    k = (k + 1) % n;
  }
  for (let i = 0; i < x.length; i++) x[i] *= Math.min(1, (x.length - i) / (0.25 * SR));
  return x;
}

/** A bowed string section note: three slightly detuned saws (band-limited), slow in and out. */
function strings(into: Float32Array, start: number, seconds: number, hz: number, gain: number, attack = 0.9, release = 1.6) {
  const s = at(start);
  const len = Math.round((seconds + release) * SR);
  for (const cents of [-7, 0, 6]) {
    const f = hz * Math.pow(2, cents / 1200);
    const dt = f / SR;
    let ph = (cents + 7) / 23;
    for (let i = 0; i < len && s + i < into.length; i++) {
      const t = i / SR;
      const vib = 1 + 0.0016 * Math.sin(2 * Math.PI * 5.1 * t + cents);
      ph += dt * vib;
      if (ph >= 1) ph -= 1;
      let v = 2 * ph - 1;
      if (ph < dt) {
        const u = ph / dt;
        v -= u + u - u * u - 1;
      } else if (ph > 1 - dt) {
        const u = (ph - 1) / dt;
        v -= u * u + u + u + 1;
      }
      const env = Math.min(1, t / attack) * (t < seconds ? 1 : Math.max(0, 1 - (t - seconds) / release));
      into[s + i] += v * env * gain;
    }
  }
}

/** A frame drum: a low skin thump with a little slap. */
function drum(into: Float32Array, start: number, gain: number) {
  thump(into, start, 120, 52, 0.22, gain);
  const slap = buf(0.3);
  burst(slap, 0, 0.03, 1);
  band(slap, 180, 900);
  const s = at(start);
  for (let i = 0; i < slap.length && s + i < into.length; i++) into[s + i] += slap[i] * gain * 0.35;
}

{
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");
  const manifestFile = join(root, "public", "vo", "manifest.json");
  if (!existsSync(manifestFile)) throw new Error("Run npm run voice first: the score follows the narration's timing.");
  const plan = layout(JSON.parse(readFileSync(manifestFile, "utf8")).lines);
  const sceneAt = (id: string) => plan.shots.find((s) => s.id === id)!.from / FPS;
  const voiceAt = (id: string) => {
    const s = plan.shots.find((x) => x.id === id)!;
    return (s.from + s.voiceAt) / FPS;
  };
  const bell = plan.bell / FPS;
  const LENGTH = plan.total / FPS + 2;

  // Each section starts on the first bar at or after its scene.
  type Texture = "dawn" | "gap" | "rome" | "proof" | "threat" | "attack" | "forge" | "close";
  const SECTIONS: [number, Texture][] = [
    [0, "dawn"],
    [sceneAt("gap"), "gap"],
    [sceneAt("plates") - 0.3, "rome"],
    [sceneAt("sale"), "proof"],
    [sceneAt("keys"), "threat"],
    [sceneAt("attacks"), "attack"],
    [sceneAt("forge"), "forge"],
    [sceneAt("close"), "close"],
  ];
  // Chords as [root midi, minor?]: D minor, with its relatives.
  const Dm: [number, boolean] = [50, true];
  const C: [number, boolean] = [48, false];
  const Bb: [number, boolean] = [46, false];
  const A: [number, boolean] = [45, false];
  const Gm: [number, boolean] = [43, true];
  const F: [number, boolean] = [53, false];
  const D: [number, boolean] = [50, false];
  const CHORDS: Record<Texture, [number, boolean][]> = {
    dawn: [Dm, Dm, Bb, C],
    gap: [Dm, Bb, Gm, A],
    rome: [Dm, C, Bb, A],
    proof: [Dm, Bb, F, C],
    threat: [Gm, Dm, Bb, A],
    attack: [Gm, Dm, Bb, A],
    forge: [Dm, Bb, C, A],
    close: [Bb, Gm, A, D],
  };

  const BPM = 72;
  const beat = 60 / BPM;
  const bar = 4 * beat;
  const lyre = buf(LENGTH);
  const pad = buf(LENGTH);
  const perc = buf(LENGTH);
  const play = (time: number, midiNote: number, vel: number, bright = 0.5, long = 3.2) => {
    const n = pluck(midi(midiNote), long, bright, 0.9965 + 0.002 * (1 - (midiNote - 40) / 40));
    const s = at(time + 0.006 * noise());
    const g = vel * (0.92 + 0.08 * noise());
    for (let i = 0; i < n.length && s + i < lyre.length; i++) lyre[s + i] += n[i] * g;
  };

  let section = 0;
  let since = 0;
  let held = false;
  for (let k = 0; k * bar < LENGTH - 1; k++) {
    const t0 = k * bar;
    while (section + 1 < SECTIONS.length && SECTIONS[section + 1][0] <= t0 + 0.2) {
      section++;
      since = 0;
    }
    const tex = SECTIONS[section][1];
    const list = CHORDS[tex];
    const [r, minor] = list[Math.min(since, list.length - 1)];
    const last = tex === "close" && since >= list.length - 1;
    const third = minor ? 3 : 4;
    const tones = [r, r + 7, r + 12, r + 12 + third, r + 19, r + 24];
    since++;
    if (held) continue;

    // strings: the chord, low and slow; the last one held to the end
    const padGain = { dawn: t0 < voiceAt("hook") ? 0 : 0.016, gap: 0.022, rome: 0.028, proof: 0.026, threat: 0.032, attack: 0.036, forge: 0.03, close: 0.034 }[tex];
    const padLen = last ? LENGTH - t0 : bar;
    if (padGain > 0) {
      for (const m of [r, r + 7, r + 12, r + 12 + third]) strings(pad, t0, padLen, midi(m), padGain, last ? 2.2 : 0.9, last ? 2.5 : 1.6);
      if (tex === "threat" || tex === "attack" || tex === "close") strings(pad, t0, padLen, midi(r - 12), padGain * 0.9, 1.2, 1.6);
    }

    // the lyre
    if (last) {
      // a slow rolled chord on the last word, held under the bell
      tones.forEach((m, i) => play(t0 + i * 0.07, m, 0.5 - i * 0.04, 0.45, 5));
      held = true;
      continue;
    }
    if (tex === "dawn" || tex === "gap" || tex === "close") {
      play(t0, tones[0], 0.55, 0.35, 3.6);
      play(t0 + 2 * beat, tones[2], 0.42, 0.4);
      if (k % 2 === 1) play(t0 + 3.5 * beat, tones[4], 0.3, 0.5);
      if (tex === "gap") play(t0 + beat, tones[1], 0.3, 0.35);
    } else if (tex === "rome" || tex === "forge") {
      const order = [0, 1, 2, 3, 4, 3, 2, 1];
      order.forEach((ti, j) => play(t0 + (j * beat) / 2, tones[ti], j % 2 ? 0.3 : 0.42, 0.5));
    } else if (tex === "proof") {
      [0, 2, 1, 3].forEach((ti, j) => play(t0 + j * beat, tones[ti], 0.4, 0.5));
      for (let j = 0; j < 4; j++) play(t0 + j * beat, r - 12, 0.32, 0.2, 1.2);
    } else {
      const order = [0, 2, 1, 3, 0, 2, 1, 4];
      order.forEach((ti, j) => play(t0 + (j * beat) / 2, tones[ti] - 12 * (ti < 2 ? 0 : 1), j % 2 ? 0.28 : 0.4, 0.35));
      drum(perc, t0, 0.5);
      drum(perc, t0 + 1.5 * beat, 0.3);
      if (tex === "attack") {
        drum(perc, t0 + 2 * beat, 0.42);
        drum(perc, t0 + 3 * beat, 0.36);
        drum(perc, t0 + 3.5 * beat, 0.26);
      }
    }
  }
  // the lyre's wooden body: a warm low resonance and a little air
  biquad(lyre, "peak", 240, 1.1, 3);
  biquad(lyre, "peak", 2600, 0.9, -4);
  biquad(pad, "lowpass", 1500, 0.6);
  biquad(pad, "lowpass", 2400, 0.6);
  const mix = buf(LENGTH);
  for (let i = 0; i < mix.length; i++) mix[i] = lyre[i] * 0.85 + pad[i] + perc[i] * 0.55;
  highpass(mix, 38);
  for (let i = 0; i < mix.length; i++) mix[i] *= Math.min(1, i / (1.5 * SR), (mix.length - i) / (2 * SR));
  wav("bed", hall(mix, 0.32, 2.6), 0.7);

  // The ending: a bronze bell struck over a low D on the lyre, left to ring.
  const end = buf(6);
  kansa(end, 0, 293.66, 1, 1.4);
  const low = pluck(midi(38), 5.5, 0.3, 0.999);
  for (let i = 0; i < low.length; i++) end[i] += low[i] * 0.5;
  for (let i = 0; i < end.length; i++) end[i] *= Math.min(1, (end.length - i) / (1.5 * SR));
  wav("end", hall(end, 0.3, 2.8), 0.7);
  console.log(`score: ${LENGTH.toFixed(1)}s, bell at ${bell.toFixed(1)}s`);
}

// --- the trailer: the same lyre and strings, quicker, with drums, cut to the trailer's cuts ---

// Hit: a boom for a cut, a low skin and a bronze ring in a hall.
{
  const x = buf(4);
  thump(x, 0, 110, 34, 0.8, 1);
  const n = buf(4);
  burst(n, 0, 0.07, 0.7);
  band(n, 60, 1600);
  for (let i = 0; i < x.length; i++) x[i] += n[i];
  kansa(x, 0.005, 146.83, 0.22, 0.7);
  wav("hit", hall(lowpass(x, 5000), 0.34, 3), 0.85);
}

{
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");
  const manifestFile = join(root, "public", "vo", "manifest.json");
  const trailer = trailerLayout(JSON.parse(readFileSync(manifestFile, "utf8")).lines);
  const sec = (f: number) => f / FPS;
  const LENGTH = sec(trailer.total) + 2;
  const bell = sec(trailer.bell);
  const beat = BEAT;
  const bar = 4 * beat;

  // Each act starts on the beat at or before its first word.
  const acts: [number, Act][] = [];
  for (const c of trailer.cuts) if (acts.at(-1)?.[1] !== c.act) acts.push([Math.floor(sec(c.first) / beat + 1e-6) * beat, c.act]);
  acts[0][0] = 0;
  const actOf = (time: number) => {
    let k = 0;
    while (k + 1 < acts.length && acts[k + 1][0] <= time + 1e-6) k++;
    return k;
  };

  const Dm: [number, boolean] = [50, true];
  const C: [number, boolean] = [48, false];
  const Bb: [number, boolean] = [46, false];
  const A: [number, boolean] = [45, false];
  const Gm: [number, boolean] = [43, true];
  const F: [number, boolean] = [53, false];
  const D: [number, boolean] = [50, false];
  const CHORDS: Record<Act, [number, boolean][]> = {
    intro: [Dm, Dm, Bb, C],
    rome: [Dm, C, Bb, A],
    deed: [Dm, Bb, F, C],
    proof: [A],
    threat: [Gm, Gm],
    attack: [Gm, Dm, Bb, A],
    close: [Bb, Gm, A, A],
  };

  const lyre = buf(LENGTH);
  const pad = buf(LENGTH);
  const perc = buf(LENGTH);
  // The beats of breath before a rest cut, where only the strings already sounding carry on.
  const rests = trailer.cuts.filter((c) => c.rest).map((c) => [sec(c.first) - c.rest * beat - 0.02, sec(c.first) - 0.02]);
  const quiet = (time: number) => rests.some(([a, b]) => time >= a && time < b);
  const play = (time: number, midiNote: number, vel: number, bright = 0.5, long = 3) => {
    if (quiet(time)) return;
    const n = pluck(midi(midiNote), long, bright, 0.9965 + 0.002 * (1 - (midiNote - 40) / 40));
    const s = at(time + 0.005 * noise());
    for (let i = 0; i < n.length && s + i < lyre.length; i++) lyre[s + i] += n[i] * vel * (0.92 + 0.08 * noise());
  };
  /** Noise through a rising band, swelling into `end`, then cut. */
  const riser = (end: number, seconds: number, gain: number) => {
    const s = at(end - seconds);
    let lp = 0;
    let lp2 = 0;
    for (let i = 0; i < seconds * SR && s + i < perc.length; i++) {
      const u = i / (seconds * SR);
      const a = Math.exp((-2 * Math.PI * (200 + 4800 * u * u)) / SR);
      lp = (1 - a) * noise() + a * lp;
      lp2 = (1 - a) * lp + a * lp2;
      perc[s + i] += (lp - lp2) * 5 * gain * u * u;
    }
  };
  const heart = (time: number, gain: number) => {
    thump(perc, time, 75, 44, 0.16, gain);
    thump(perc, time + 0.2, 70, 42, 0.14, gain * 0.7);
  };

  for (let k = 0; k * beat < LENGTH - 1; k++) {
    const tb = k * beat;
    if (tb >= bell - 0.05) break;
    if (quiet(tb)) continue;
    const ai = actOf(tb);
    const [start, act] = acts[ai];
    const since = Math.round((tb - start) / beat);
    const list = CHORDS[act];
    const [r, minor] = list[Math.floor(since / 4) % list.length];
    const tones = [r, r + 7, r + 12, r + 12 + (minor ? 3 : 4), r + 19, r + 24];
    const onBar = since % 4 === 0;
    const next = acts[ai + 1]?.[0] ?? bell;
    const len = Math.min(bar, next - tb, bell - tb);

    if (act === "intro") {
      clock(perc, tb, 0.16, 2100);
      clock(perc, tb + beat / 2, 0.1, 1600);
      if (onBar) {
        // no heartbeat under the first line: its thump on "plot" turned it into "flood"
        const opening = trailer.cuts[0];
        if (tb > 0.2 && (tb < sec(opening.first) - 0.3 || tb > sec(opening.at + opening.voiced))) heart(tb, 0.5);
        for (const m of [r - 12, r, r + 7]) strings(pad, tb, len, midi(m), 0.022, 1.4, 1.2);
        play(tb, tones[5], 0.3, 0.55);
      }
    } else if (act === "rome") {
      if (onBar) {
        for (const m of [r, r + 7, r + 12, tones[3]]) strings(pad, tb, len, midi(m), 0.026, 0.6, 1.4);
        [0, 1, 2, 3, 4, 3, 2, 1].forEach((ti, j) => tb + (j * beat) / 2 < next - 0.05 && play(tb + (j * beat) / 2, tones[ti], j % 2 ? 0.3 : 0.42));
      }
      if (since % 2 === 0) drum(perc, tb, since % 4 === 0 ? 0.55 : 0.4);
      clock(perc, tb, 0.08, 2100);
    } else if (act === "deed") {
      if (onBar) {
        for (const m of [r - 12, r, r + 7, r + 12, tones[3]]) strings(pad, tb, len, midi(m), 0.028, 0.4, 1.4);
        [0, 2, 1, 3, 2, 4, 3, 5].forEach((ti, j) => tb + (j * beat) / 2 < next - 0.05 && play(tb + (j * beat) / 2, tones[ti], j % 2 ? 0.3 : 0.44));
      }
      const accent = [0.55, 0.3, 0.45, 0.35][since % 4];
      drum(perc, tb, accent);
      if (since % 4 === 1 || since % 4 === 3) drum(perc, tb + beat / 2, 0.25);
    } else if (act === "proof") {
      if (since === 0) {
        for (const m of [r - 12, r, r + 7, r + 12, tones[3]]) strings(pad, tb, next - tb, midi(m), 0.03, 0.05, 1.6);
        tones.forEach((m, i) => play(tb + i * 0.04, m, 0.42 - i * 0.04, 0.5, 3.5));
      }
    } else if (act === "threat") {
      if (onBar) for (const m of [r - 12, r, r + 7]) strings(pad, tb, len, midi(m), 0.03, 0.8, 1.2);
      if (onBar) heart(tb, 0.6);
      clock(perc, tb, 0.08, 2600);
      if (since === 0) play(tb, r - 12, 0.5, 0.2, 4);
    } else if (act === "attack") {
      if (onBar) {
        for (const m of [r - 12, r, r + 7, r + 12, tones[3]]) strings(pad, tb, len, midi(m), 0.032, 0.3, 1.4);
        [0, 2, 1, 3, 0, 2, 1, 4].forEach((ti, j) => tb + (j * beat) / 2 < next - 0.05 && play(tb + (j * beat) / 2, tones[ti] - (ti < 2 ? 0 : 12), j % 2 ? 0.28 : 0.4, 0.35));
      }
      [0.6, 0.3].forEach((g, j) => drum(perc, tb + (j * beat) / 2, g * (since % 4 === 0 ? 1 : 0.8)));
    } else if (act === "close") {
      if (onBar) {
        for (const m of [r - 12, r, r + 7, r + 12, tones[3]]) strings(pad, tb, len, midi(m), 0.034, 0.8, 1.8);
        play(tb, tones[0], 0.5, 0.35, 4);
        play(tb + 2 * beat, tones[2], 0.38, 0.4, 3);
      }
      if (since < 4 && since % 2 === 0) drum(perc, tb, 0.45);
    }
  }
  // Risers into the attacks and into the close; the one into "Refused" is cut off by the hit.
  for (const act of ["attack", "close"] as Act[]) {
    const a = acts.find(([, x]) => x === act);
    if (a) riser(a[0], 2 * beat, act === "close" ? 0.5 : 0.35);
  }
  // The ending: a rolled D major on the bell, held.
  {
    const [r] = D;
    for (const m of [r - 12, r, r + 7, r + 12, r + 16]) strings(pad, bell, LENGTH - bell, midi(m), 0.03, 1.6, 2.2);
    [r, r + 7, r + 12, r + 16, r + 19, r + 24].forEach((m, i) => play(bell + i * 0.07, m, 0.5 - i * 0.04, 0.45, 5));
  }
  biquad(lyre, "peak", 240, 1.1, 3);
  biquad(lyre, "peak", 2600, 0.9, -4);
  biquad(pad, "lowpass", 1600, 0.6);
  biquad(pad, "lowpass", 2600, 0.6);
  const mix = buf(LENGTH);
  for (let i = 0; i < mix.length; i++) mix[i] = lyre[i] * 0.85 + pad[i] + perc[i] * 0.6;
  highpass(mix, 36);
  for (let i = 0; i < mix.length; i++) mix[i] *= Math.min(1, i / (0.05 * SR), (mix.length - i) / (2 * SR));
  wav("trailer-bed", hall(mix, 0.28, 2.4), 0.75);
  console.log(`trailer score: ${LENGTH.toFixed(1)}s, ${acts.map(([s, a]) => `${a} ${s.toFixed(2)}`).join(", ")}, bell ${bell.toFixed(2)}s`);
}
