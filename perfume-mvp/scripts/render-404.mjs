// Renders the looping 404 film (wide + tall) and its poster frames into public/videos.
import { execSync } from "node:child_process";

const cfg = "--config=remotion/remotion.config.ts";
for (const [id, name] of [["NotFoundWide", "404-wide"], ["NotFoundTall", "404-tall"]]) {
  execSync(`npx remotion render remotion/index.ts ${id} public/videos/${name}.mp4 ${cfg} --crf=30 --codec=h264 --muted`, { stdio: "inherit" });
  execSync(`npx remotion still remotion/index.ts ${id} public/videos/${name}.jpg ${cfg} --frame=0 --image-format=jpeg --jpeg-quality=82`, { stdio: "inherit" });
}
