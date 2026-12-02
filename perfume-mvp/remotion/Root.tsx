import { Composition } from "remotion";
import { HeroLoop, HERO_FRAMES } from "./HeroLoop";
import { HowItWorks, HOW_FRAMES } from "./HowItWorks";

export const RemotionRoot = () => (
  <>
    <Composition id="HeroLoop" component={HeroLoop} durationInFrames={HERO_FRAMES} fps={30} width={1280} height={720} />
    <Composition id="HowItWorks" component={HowItWorks} durationInFrames={HOW_FRAMES} fps={30} width={1280} height={720} />
  </>
);
