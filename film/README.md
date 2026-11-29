# The Title Deed film

The demo video, built in code. The sample plot from the real run (Khasra 112/4, Gomti Nagar, Lucknow) tells its own story: the double sale it survived, the Chola copper plates bound on one ring, the real sale and the refused one checked live on the testnet, the stolen-key attempts, and a real forge attempt on the live site.

- **Picture:** [Remotion](https://www.remotion.dev/) motion graphics around real screenshots of title-deed.vercel.app, taken by `scripts/screens.ts`.
- **Voice:** Deepgram Aura-2 (`aura-2-athena-en`), timed word by word with Deepgram Nova-3 for the captions.
- **Sound:** synthesized in `scripts/sfx.ts`, no samples: a tanpura drone on D, a kansa bell, stamps, seals and plates.
- **Facts:** every number in `src/script.ts` comes from the README's sources or from `web/public/run.json`.

## Build it

Needs Node 22+, ffmpeg, Python 3 with Pillow, and Google Chrome. Generated files go in `public/` and `out/` (both ignored by git).

```bash
npm install
npm run assets                                 # fonts and engravings from ../web, re-toned wallpapers
npm run screens                                # screenshots of the live site
npm run sfx                                    # music and sound effects
DEEPGRAM_ENV=<file with TTS> npm run voice      # narration; the Deepgram key stays in that file
npm run render && npm run master               # out/title-deed.mp4
npm run thumbnails
```

`node scripts/stills.ts <scene,scene> <fractions>` renders review frames.
