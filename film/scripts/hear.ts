// Transcribes each narration take with Deepgram Nova-3 and prints what it heard, to check how the
// voice said names, numbers and initials.
//
//   node --env-file=<file holding TTS> scripts/hear.ts [id,id]

import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const key = process.env.DEEPGRAM_KEY ?? process.env.TTS;
if (!key) throw new Error("no key");
const manifest = JSON.parse(readFileSync(join(root, "public", "vo", "manifest.json"), "utf8"));
const only = process.argv[2]?.split(",");
for (const [id, take] of Object.entries(manifest.lines) as [string, { file: string }][]) {
  if (only && !only.includes(id)) continue;
  const flac = spawnSync("ffmpeg", ["-loglevel", "error", "-i", join(root, "public", take.file), "-ar", "16000", "-ac", "1", "-f", "flac", "pipe:1"], { maxBuffer: 64 << 20 }).stdout;
  const res = await fetch("https://api.deepgram.com/v1/listen?model=nova-3&smart_format=true", {
    method: "POST",
    headers: { Authorization: `Token ${key}`, "Content-Type": "audio/flac" },
    body: new Uint8Array(flac),
  });
  const json = (await res.json()) as { results: { channels: { alternatives: { transcript: string }[] }[] } };
  console.log(`${id}: ${json.results.channels[0].alternatives[0].transcript}\n`);
}
