import { expect, test } from "@playwright/test";

test("the home page shows CC Simulator (task 1)", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "CC Simulator" })).toBeVisible();
  await expect(page.getByRole("link", { name: "I have an invitation code" })).toBeVisible();
});

test("private pages redirect to the login page", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login\?next=%2Fdashboard/);
  await expect(page.getByRole("button", { name: "Log in" })).toBeVisible();
});

test("the home page shows the explainer, the gameplay video and the screenshots", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "How it works" })).toBeVisible();
  await expect(page.getByTestId("how-it-works-stage")).toBeVisible();
  await expect(page.getByRole("button", { name: /Step 1\s*Take the call/ })).toBeVisible();
  await page.getByRole("button", { name: /Step 3\s*Level up/ }).click();
  await expect(page.getByTestId("how-it-works-stage")).toHaveAttribute("data-act", "rewards");

  const video = page.getByTestId("gameplay-video");
  await expect(video.locator("source")).toHaveCount(2);
  await expect(page.getByTestId("screenshot-gallery").locator("img")).toHaveCount(9);
  await expect(page.getByText(/CC Simulator v\d+\.\d+\.\d+/)).toBeVisible();
});

test("the media files are served", async ({ request }) => {
  for (const file of [
    "/media/videos/how-it-works.mp4",
    "/media/videos/gameplay.mp4",
    "/media/how-it-works/step-1.png",
    "/media/screenshots/results.png",
  ]) {
    const res = await request.head(file);
    expect(res.status(), file).toBe(200);
  }
});

test("the how it works page plays the animation and offers both videos", async ({ page }) => {
  await page.goto("/how-it-works");
  await expect(page.getByRole("heading", { level: 1, name: "How CC Simulator works" })).toBeVisible();
  await expect(page.getByTestId("how-it-works-stage")).toBeVisible();
  await expect(page.getByTestId("explainer-video")).toBeVisible();
  await expect(page.getByRole("link", { name: "Download the video (MP4)" })).toHaveCount(2);
});
