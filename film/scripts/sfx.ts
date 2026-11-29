// Synthesizes the film's sound in code (no samples, no licences): public/sfx/*.wav
//
// The bed is a tanpura on D: Pa, Sa, Sa, low Sa, round and round, each string with the buzzing
// bridge (jawari) that sweeps its overtones upward as it rings. The ending is one kansa (bell
// bronze) bowl struck over a last low Sa. The rest are the film's objects: stamps, lac seals,
// copper plates, coins, a pen on paper.
//
//   node scripts/sfx.ts

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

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

// --- the bed: a tanpura on D ---
{
  const SA = midi(50); // D3
  const strings = {
    pa: tanpura(midi(45), 5.2, 0.9), // A2
    sa1: tanpura(SA, 5.0, 1),
    sa2: tanpura(SA * 1.0004, 5.0, 0.95),
    low: tanpura(midi(38), 6.2, 0.8), // D2
  };
  const CYCLE = 4.6;
  const PATTERN: [number, keyof typeof strings, number][] = [
    [0, "pa", 0.8],
    [1.15, "sa1", 0.7],
    [1.75, "sa2", 0.7],
    [2.35, "low", 1],
  ];
  const LENGTH = 190;
  const x = buf(LENGTH + 7);
  for (let c = 0; c * CYCLE < LENGTH; c++) {
    for (const [t, s, g] of PATTERN) {
      const start = at(c * CYCLE + t + noise() * 0.012);
      const src = strings[s];
      const gain = g * (0.92 + 0.08 * noise());
      for (let i = 0; i < src.length && start + i < x.length; i++) x[start + i] += src[i] * gain;
    }
  }
  // a soft drone of Sa and Pa underneath, so the bed never drops out
  for (let i = 0; i < x.length; i++) {
    const t = i / SR;
    x[i] += 0.05 * (Math.sin(2 * Math.PI * midi(38) * t) + 0.6 * Math.sin(2 * Math.PI * midi(45) * t + 1)) * (1 + 0.1 * Math.sin(2 * Math.PI * 0.11 * t));
  }
  highpass(x, 40);
  for (let i = 0; i < x.length; i++) x[i] *= Math.min(1, i / (2 * SR), (x.length - i) / (3 * SR));
  wav("bed", room(x, 0.25, 1.4), 0.7);

  // The ending: the bowl struck, a low Sa under it, left to ring.
  const end = buf(6);
  kansa(end, 0, 293.66, 1, 1.4);
  const low = strings.low;
  for (let i = 0; i < low.length && i < end.length; i++) end[i] += low[i] * 0.35;
  for (let i = 0; i < end.length; i++) end[i] *= Math.min(1, (end.length - i) / (1.5 * SR));
  wav("end", room(end, 0.28, 1.4), 0.7);
}
