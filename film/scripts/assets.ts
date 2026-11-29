// Gathers the film's still assets into public/: the site's fonts and engravings, the Leiden plates
// photo, and two more engravings from the wallpaper set, re-toned onto the site's palette.
//
//   node scripts/assets.ts

import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const film = join(dirname(fileURLToPath(import.meta.url)), "..");
const web = join(film, "..", "web");
const walls = join(film, "..", "..", "UI-elements", "wallpapers");
const pub = join(film, "public");
mkdirSync(join(pub, "fonts"), { recursive: true });
mkdirSync(join(pub, "img"), { recursive: true });

const fonts: [string, string][] = [
  ["rozha-one", "rozha-one-latin-400-normal.woff2"],
  ["hind", "hind-latin-400-normal.woff2"],
  ["hind", "hind-latin-500-normal.woff2"],
  ["hind", "hind-latin-600-normal.woff2"],
  ["hind", "hind-latin-700-normal.woff2"],
  ["ibm-plex-mono", "ibm-plex-mono-latin-400-normal.woff2"],
  ["ibm-plex-mono", "ibm-plex-mono-latin-500-normal.woff2"],
];
for (const [pkg, file] of fonts) copyFileSync(join(web, "node_modules", "@fontsource", pkg, "files", file), join(pub, "fonts", file));

for (const img of ["helmet-2400.webp", "broken-bridge-2400.webp", "aqueduct-2400.webp", "horse-2400.webp", "leiden-plates-1280.webp"]) copyFileSync(join(web, "public", "img", img), join(pub, "img", img));
copyFileSync(join(web, "public", "mark.svg"), join(pub, "img", "mark.svg"));

// The colossal foot (land outlives its owners) and the fallen columns (keys will fall).
for (const [src, name, ramp] of [["HYSfFDAaEAAx10k.jpeg", "foot", "bronze"], ["HYSfBI7b0AA4a-q.jpeg", "ruins", "copper"]]) {
  const run = spawnSync("python3", [join(film, "scripts", "tone.py"), join(walls, src), join(pub, "img", name), ramp], { encoding: "utf8" });
  if (run.status !== 0) throw new Error(run.stderr);
  process.stdout.write(run.stdout);
}
// The Leiden plates off their white studio background, so they sit on the film's paper.
{
  const run = spawnSync("python3", [join(film, "scripts", "cutout.py"), join(pub, "img", "leiden-plates-1280.webp"), join(pub, "img", "leiden-cutout.webp")], { encoding: "utf8" });
  if (run.status !== 0) throw new Error(run.stderr);
  process.stdout.write(run.stdout);
}
console.log("fonts and images in public/");
