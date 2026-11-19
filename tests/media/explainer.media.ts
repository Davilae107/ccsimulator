import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "@playwright/test";
import { DURATION } from "../../src/components/how-it-works/timeline";
import { encodeFrames } from "./ffmpeg";
import { OUT, VIDEO_SIZE } from "./helpers";

// Stills and video of the Three.js explainer (/how-it-works?record=1). The scene is a
// pure function of time, so the video is rendered frame by frame at a steady 30 fps,
// however fast or slow this machine is.

const FPS = 30;
const HOLD_END_SECONDS = 1.5;

const STILLS = [
  { file: "step-1.png", t: 8.1 }, // the call, all messages on screen
  { file: "step-2.png", t: 16.9 }, // the evaluation complete
  { file: "step-3.png", t: 24.0 }, // rank up, badge and streak
];

test("explainer stills and video", async ({ browser, baseURL }) => {
  test.setTimeout(20 * 60_000);
  const context = await browser.newContext({ baseURL, viewport: VIDEO_SIZE, deviceScaleFactor: 1 });
  const page = await context.newPage();
  await page.goto("/how-it-works?record=1&freeze=1&t=0");
  await page.waitForFunction(() => typeof window.__explainerSeek === "function", null, { timeout: 60_000 });

  for (const still of STILLS) {
    await page.evaluate((t) => window.__explainerSeek!(t), still.t);
    await page.screenshot({ path: `${OUT}/how-it-works/${still.file}` });
  }
  // MEDIA_STILLS_ONLY=1 skips the video, to check scene changes quickly.
  if (process.env.MEDIA_STILLS_ONLY === "1") {
    await context.close();
    return;
  }

  const dir = mkdtempSync(path.join(tmpdir(), "ccsim-frames-"));
  const total = Math.round((DURATION + HOLD_END_SECONDS) * FPS);
  for (let i = 0; i < total; i++) {
    const t = Math.min(i / FPS, DURATION - 0.001);
    await page.evaluate((time) => window.__explainerSeek!(time), t);
    await page.screenshot({
      path: path.join(dir, `frame-${String(i + 1).padStart(5, "0")}.jpg`),
      type: "jpeg",
      quality: 92,
    });
  }
  await context.close();

  encodeFrames(path.join(dir, "frame-%05d.jpg"), FPS, `${OUT}/videos/how-it-works`);
  rmSync(dir, { recursive: true, force: true });
});
