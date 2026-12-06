// Renders the how-to videos + a poster frame each into public/videos/tutorials. Run: npm run video:tutorials
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";

const out = "public/videos/tutorials";
mkdirSync(out, { recursive: true });
const cfg = "--config=remotion/remotion.config.ts";
const list = [
  ["TutSignUp", "sign-up", 150], ["TutFindPost", "find-post", 400],
  ["TutAddPerfume", "add-perfume", 480], ["TutBulkImport", "bulk-import", 380],
];
for (const [id, name, posterFrame] of list) {
  execFileSync("npx", ["remotion", "render", "remotion/index.ts", id, `${out}/${name}.mp4`, cfg, "--codec=h264", "--crf=30", "--muted"], { stdio: "inherit", shell: true });
  execFileSync("npx", ["remotion", "still", "remotion/index.ts", id, `${out}/${name}.jpg`, cfg, `--frame=${posterFrame}`, "--image-format=jpeg", "--jpeg-quality=70"], { stdio: "inherit", shell: true });
}
