import { Composition } from "remotion";
import { HeroLoop, HERO_FRAMES } from "./HeroLoop";
import { HowItWorks, HOW_FRAMES } from "./HowItWorks";
import { AuthLoop, AUTH_FRAMES } from "./AuthLoop";
import { NotFoundLoop, NOT_FOUND_FRAMES } from "./NotFoundLoop";
import { Tutorial, totalFrames } from "./tutorials/kit";
import { SignUpScene, SIGNUP_FRAMES, FindPostScene, FIND_FRAMES, AddPerfumeScene, ADD_FRAMES, BulkImportScene, BULK_FRAMES } from "./tutorials/scenes";

const tut = (id: string, frames: number, p: Parameters<typeof Tutorial>[0]) => (
  <Composition id={id} component={() => <Tutorial {...p} />} durationInFrames={totalFrames(frames)} fps={30} width={1280} height={720} />
);

export const RemotionRoot = () => (
  <>
    <Composition id="HeroLoop" component={HeroLoop} durationInFrames={HERO_FRAMES} fps={30} width={1280} height={720} />
    <Composition id="HowItWorks" component={HowItWorks} durationInFrames={HOW_FRAMES} fps={30} width={1280} height={720} />
    <Composition id="AuthLoop" component={AuthLoop} durationInFrames={AUTH_FRAMES} fps={30} width={1080} height={1080} />
    <Composition id="NotFoundWide" component={NotFoundLoop} durationInFrames={NOT_FOUND_FRAMES} fps={30} width={1600} height={900} />
    <Composition id="NotFoundTall" component={NotFoundLoop} durationInFrames={NOT_FOUND_FRAMES} fps={30} width={1080} height={1200} />
    {tut("TutSignUp", SIGNUP_FRAMES, { title: "Create your account", sub: "Sign up in under a minute", cta: "Ready? Join free", ctaUrl: "cloudperfumebd.com/signup", Scene: SignUpScene, sceneFrames: SIGNUP_FRAMES })}
    {tut("TutFindPost", FIND_FRAMES, { title: "Find a sell post", sub: "Search, filter, compare, message the seller", cta: "Browse real sell posts", ctaUrl: "cloudperfumebd.com/perfumes", Scene: FindPostScene, sceneFrames: FIND_FRAMES })}
    {tut("TutAddPerfume", ADD_FRAMES, { title: "Post a perfume", sub: "Add a sell post in a minute", cta: "Start selling today", ctaUrl: "cloudperfumebd.com/signup", Scene: AddPerfumeScene, sceneFrames: ADD_FRAMES })}
    {tut("TutBulkImport", BULK_FRAMES, { title: "Add many at once", sub: "Paste your list, check it, publish", cta: "Add your whole collection", ctaUrl: "cloudperfumebd.com/signup", Scene: BulkImportScene, sceneFrames: BULK_FRAMES })}
  </>
);
