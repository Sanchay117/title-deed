import { continueRender, delayRender, staticFile } from "remotion";

// The site's world: patra (palm-leaf paper), kansa (bell bronze), tamra (copper), patina, and lac,
// the red resin seals were pressed in. Same tokens as web/src/style.css.

const FACES: [string, string, string][] = [
  ["Rozha One", "rozha-one-latin-400-normal.woff2", "400"],
  ["Hind", "hind-latin-400-normal.woff2", "400"],
  ["Hind", "hind-latin-500-normal.woff2", "500"],
  ["Hind", "hind-latin-600-normal.woff2", "600"],
  ["Hind", "hind-latin-700-normal.woff2", "700"],
  ["IBM Plex Mono", "ibm-plex-mono-latin-400-normal.woff2", "400"],
  ["IBM Plex Mono", "ibm-plex-mono-latin-500-normal.woff2", "500"],
];

if (typeof document !== "undefined") {
  const handle = delayRender("fonts");
  Promise.all(
    FACES.map(([family, file, weight]) => {
      const face = new FontFace(family, `url(${staticFile(`fonts/${file}`)})`, { weight });
      return face.load().then(() => document.fonts.add(face));
    }),
  ).then(() => continueRender(handle));
}

export const fonts = {
  display: "'Rozha One', Georgia, serif",
  text: "'Hind', 'Helvetica Neue', sans-serif",
  mono: "'IBM Plex Mono', Menlo, monospace",
};

export const ink = {
  patra: "#f2e9da",
  patra2: "#e8dbc4",
  patra3: "#dccaad",
  kansa: "#2b1e17",
  kansa2: "#4a3628",
  night: "#1a120b",
  gold: "#e2c08a",
  tamra: "#b0582f",
  tamraDeep: "#8a4022",
  patina: "#2f7564",
  patinaNight: "#0e201d",
  patinaPale: "#b9d3c6",
  lac: "#9f2228",
  lacInk: "#3a1012",
  /** Body text on patra, and on kansa. */
  onPatra: "#2b1e17",
  onKansa: "#efe3cf",
  dimOnKansa: "#b9a58c",
  dimOnPatra: "#6f5a47",
};
