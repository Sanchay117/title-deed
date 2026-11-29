// Checks the finished film: transcribes its mixed sound with Deepgram Nova-3 (if the voice reads
// cleanly over the music, the transcript matches the script), and pulls a contact sheet of frames.
//
//   node --env-file=<file holding TTS> scripts/check.ts            the film
//   node --env-file=<file holding TTS> scripts/check.ts trailer    the trailer

import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { SCRIPT } from "../src/script.ts";
import { trailerLayout } from "../src/trailer.ts";

const out = join(dirname(fileURLToPath(import.meta.url)), "..", "out");
const trailer = process.argv[2] === "trailer";
const film = join(out, trailer ? "title-deed-trailer.mp4" : "title-deed.mp4");
const key = process.env.DEEPGRAM_KEY ?? process.env.TTS;
if (!key) throw new Error("no key");

const flac = spawnSync("ffmpeg", ["-loglevel", "error", "-i", film, "-vn", "-ar", "16000", "-ac", "1", "-f", "flac", "pipe:1"], { maxBuffer: 256 << 20 }).stdout;
const res = await fetch("https://api.deepgram.com/v1/listen?model=nova-3&smart_format=true", {
  method: "POST",
  headers: { Authorization: `Token ${key}`, "Content-Type": "audio/flac" },
  body: new Uint8Array(flac),
});
const json = (await res.json()) as { results: { channels: { alternatives: { transcript: string; words: { word: string }[] }[] }[] } };
const alt = json.results.channels[0].alternatives[0];
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(Boolean);
const heard = new Set(norm(alt.transcript));
const manifest = join(out, "..", "public", "vo", "manifest.json");
const said = trailer
  ? trailerLayout(JSON.parse(readFileSync(manifest, "utf8")).lines).cuts.flatMap((c) => norm(c.words.map((w) => w.text).join(" ")))
  : SCRIPT.flatMap((l) => norm(l.say ?? l.text));
const missed = said.filter((w) => !heard.has(w));
console.log(alt.transcript);
console.log(`\n${said.length - missed.length} of ${said.length} script words heard in the mix; missed: ${[...new Set(missed)].join(", ") || "none"}`);

const sheet = join(out, trailer ? "trailer-contact.jpg" : "contact.jpg");
spawnSync("ffmpeg", ["-loglevel", "error", "-y", "-i", film, "-vf", `fps=1/${trailer ? 2 : 6},scale=480:-1,tile=5x6`, "-frames:v", "1", sheet]);
console.log(sheet);
