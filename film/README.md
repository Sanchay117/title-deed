# The Title Deed film

The demo video, built in code. Plot 1, the sample plot from the real run, tells its own story: the double sale it survived, Rome's sale by bronze and scales (Gaius, Institutes 1.119) and its deeds bound with a cord and sealed against forgers (Suetonius, Nero 17), the real sale and the refused one checked live on the testnet, the stolen-key attempts, and a real forge attempt on the live site.

- **Picture:** [Remotion](https://www.remotion.dev/) motion graphics around real screenshots of title-deed.vercel.app, taken by `scripts/screens.ts`.
- **Voice:** Deepgram Aura-2 (`aura-2-athena-en`), timed word by word with Deepgram Nova-3 for the captions.
- **Sound:** synthesized in `scripts/sfx.ts`, no samples: a plucked lyre over low strings in D minor, cut to the narration's timing, a bronze bell, wax seals, wooden tablets and a cord.
- **Facts:** every number in `src/script.ts` comes from the README's sources or from `web/public/run.json`.
- **Trailer:** about 55 seconds for X, cut from the film in `src/trailer.ts`: ten runs of the narration, each from one word to another, with their picture and sounds. It opens on the poster, lands each line on the beat of a quicker score (drums, the same lyre and strings) and ends on the same bell.

## Build it

Needs Node 22+, ffmpeg, Python 3 with Pillow, and Google Chrome. Generated files go in `public/` and `out/` (both ignored by git).

```bash
npm install
npm run assets                                 # fonts and engravings from ../web, re-toned wallpapers
npm run screens                                # screenshots of the live site
DEEPGRAM_ENV=<file with TTS> npm run voice      # narration; the Deepgram key stays in that file
npm run sfx                                    # music (timed to the narration) and sound effects
npm run render && npm run master               # out/title-deed.mp4
npm run thumbnails
npm run render:trailer && npm run master:trailer   # out/title-deed-trailer.mp4
npm run thumbnails:trailer
```

`node scripts/stills.ts <scene,scene> <fractions>` renders review frames.
