import { Composition, Still } from "remotion";
import { Film, type FilmProps } from "./Film.tsx";
import { FPS, loadLines, makePlan } from "./plan.ts";
import { Thumbnail } from "./Stills.tsx";
import { Trailer, type TrailerProps } from "./Trailer.tsx";
import { trailerLayout } from "./trailer.ts";

export function Root() {
  return (
    <>
      <Composition
        id="TitleDeed"
        component={Film}
        width={1920}
        height={1080}
        fps={FPS}
        durationInFrames={FPS * 170}
        defaultProps={{ captions: true, music: true } satisfies FilmProps}
        calculateMetadata={async ({ props }) => {
          const plan = await makePlan();
          return { durationInFrames: plan.total, props: { ...props, plan } };
        }}
      />
      {/* about fifty seconds cut from the film, for X */}
      <Composition
        id="Trailer"
        component={Trailer}
        width={1920}
        height={1080}
        fps={FPS}
        durationInFrames={FPS * 60}
        defaultProps={{} satisfies TrailerProps}
        calculateMetadata={async ({ props }) => {
          const trailer = trailerLayout(await loadLines());
          return { durationInFrames: trailer.total, props: { ...props, trailer } };
        }}
      />
      {/* the thumbnails; rendered at 1 and at 2/3 for 1920 x 1080 and 1280 x 720 */}
      <Still id="Thumbnail" component={Thumbnail} width={1920} height={1080} />
      <Still id="TrailerThumbnail" component={Thumbnail} width={1920} height={1080} defaultProps={{ tag: "Trailer" }} />
    </>
  );
}
