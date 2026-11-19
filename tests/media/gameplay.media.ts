import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { transcode } from "./ffmpeg";
import { CURSOR_SCRIPT, OUT, VIDEO_SIZE, glideClick, sayInCall, signedInState, smoothScrollTo } from "./helpers";

// Records a real call by "junior.demo" (480 XP, Trainee): the call, the evaluation,
// the Spanish translation and the rank up that unlocks level 2.

test("gameplay video", async ({ browser, baseURL }) => {
  const storageState = await signedInState(browser, baseURL!, "junior.demo");
  const dir = mkdtempSync(path.join(tmpdir(), "ccsim-video-"));
  const context = await browser.newContext({
    baseURL,
    storageState,
    viewport: VIDEO_SIZE,
    deviceScaleFactor: 1,
    recordVideo: { dir, size: VIDEO_SIZE },
  });
  await context.addInitScript(CURSOR_SCRIPT);
  const page = await context.newPage();

  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: /Welcome back/ })).toBeVisible();
  await page.mouse.move(640, 360);
  await page.waitForTimeout(2000);

  await glideClick(page, page.getByRole("link", { name: "Play", exact: true }));
  await expect(page.getByTestId("level-1")).toBeVisible();
  await page.waitForTimeout(1200);
  await smoothScrollTo(page, page.getByTestId("level-2"));
  await page.waitForTimeout(1200);
  await smoothScrollTo(page, page.getByTestId("level-1"));
  await glideClick(
    page,
    page.getByTestId("scenario-telecom-address-change").getByRole("button", { name: "Start call" }),
  );

  await expect(page.getByTestId("call-connected")).toBeVisible({ timeout: 90_000 });
  await page.waitForTimeout(1200);
  const lines = [
    "Thank you for calling SkyLink Mobile, my name is Julia. How can I help you today?",
    "I'm sorry to hear that. Can I have your account number and date of birth to verify your identity?",
    "Thank you, Maria. I will check you account now.",
    "Just to confirm, your new address is 145 Oak Avenue, Apartment 12B.",
    "Is there anything else I can help you with today?",
  ];
  for (const line of lines) {
    await sayInCall(page, line, 28);
    await page.waitForTimeout(900);
  }

  await glideClick(page, page.getByRole("button", { name: "End call" }));
  await page.waitForTimeout(700);
  await glideClick(page, page.getByRole("dialog").getByRole("button", { name: "End call" }));
  await expect(page).toHaveURL(/\/results/, { timeout: 120_000 });
  await expect(page.getByTestId("overall-score")).toBeVisible();
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/videos/gameplay-poster.png` });
  await page.waitForTimeout(1500);

  await smoothScrollTo(page, page.getByText("Scores by category"));
  await page.waitForTimeout(2200);
  await smoothScrollTo(page, page.getByTestId("corrections"), 160);
  await page.waitForTimeout(2500);

  await smoothScrollTo(page, page.getByRole("heading", { name: "Your feedback" }));
  await glideClick(page, page.getByRole("button", { name: "Traducir al español" }));
  await expect(page.getByTestId("summary")).toContainText("Saludaste");
  await page.waitForTimeout(2200);
  await smoothScrollTo(page, page.getByTestId("corrections"), 160);
  await page.waitForTimeout(2200);

  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
  await page.waitForTimeout(900);
  await glideClick(page, page.getByRole("link", { name: "Play", exact: true }));
  await expect(page.getByTestId("level-2")).toBeVisible();
  await smoothScrollTo(page, page.getByTestId("level-2"));
  await expect(page.getByTestId("level-2").getByRole("button", { name: "Start call" }).first()).toBeVisible();
  await page.waitForTimeout(2200);

  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
  await page.waitForTimeout(700);
  await glideClick(page, page.getByRole("link", { name: "Leaderboard" }));
  await expect(page.getByTestId("leaderboard")).toBeVisible();
  await page.waitForTimeout(3000);

  const video = page.video()!;
  await page.close();
  const raw = path.join(dir, "gameplay-raw.webm");
  await video.saveAs(raw);
  await context.close();
  transcode(raw, `${OUT}/videos/gameplay`);
  rmSync(dir, { recursive: true, force: true });
});
