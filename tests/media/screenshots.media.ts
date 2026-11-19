import { expect, test, type Page } from "@playwright/test";
import { E2E_ADMIN_PASSWORD } from "../e2e/fixtures";
import { OUT, sayInCall, settle, signedInState, smoothScrollTo } from "./helpers";

// Screenshots for the home page gallery and the docs (public/media/screenshots).

async function shot(page: Page, file: string) {
  await settle(page);
  await page.screenshot({ path: `${OUT}/screenshots/${file}` });
}

test("student screens", async ({ browser, baseURL }) => {
  const storageState = await signedInState(browser, baseURL!, "ana.demo");
  const context = await browser.newContext({ baseURL, storageState });
  const page = await context.newPage();

  await page.goto("/dashboard");
  await shot(page, "dashboard.png");

  await page.goto("/play");
  await shot(page, "play.png");

  await page.getByTestId("scenario-telecom-address-change").getByRole("button", { name: "Start call" }).click();
  await expect(page.getByTestId("call-connected")).toBeVisible();
  await sayInCall(page, "Thank you for calling SkyLink Mobile, my name is Ana. How can I help you today?");
  await sayInCall(
    page,
    "I'm sorry to hear that. Can I have your account number and date of birth to verify your identity?",
  );
  await sayInCall(page, "Thank you, Maria. I will check you account now.");
  await shot(page, "call.png");
  await sayInCall(page, "Just to confirm, your new address is 145 Oak Avenue, Apartment 12B.");
  await sayInCall(page, "Is there anything else I can help you with today?");

  await page.getByRole("button", { name: "End call" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "End call" }).click();
  await expect(page).toHaveURL(/\/results/, { timeout: 120_000 });
  await expect(page.getByTestId("overall-score")).toBeVisible();
  await page.waitForTimeout(6500); // let the rank/badge toasts disappear
  await shot(page, "results.png");

  await smoothScrollTo(page, page.getByText("Corrections", { exact: true }), 120);
  await shot(page, "corrections.png");

  await smoothScrollTo(page, page.getByRole("heading", { name: "Your feedback" }));
  await page.getByRole("button", { name: "Traducir al español" }).click();
  await expect(page.getByTestId("summary")).toContainText("Saludaste");
  await smoothScrollTo(page, page.getByRole("heading", { name: "Tu retroalimentación" }));
  await shot(page, "results-es.png");

  await page.goto("/profile");
  await shot(page, "profile.png");

  await page.goto("/leaderboard?period=all&scope=academy");
  await shot(page, "leaderboard.png");
  await context.close();
});

test("teacher and admin screens", async ({ browser, baseURL }) => {
  const teacherState = await signedInState(browser, baseURL!, "profe.demo");
  const teacher = await browser.newContext({ baseURL, storageState: teacherState });
  const page = await teacher.newPage();
  await page.goto("/teacher");
  await shot(page, "teacher.png");
  await page.getByRole("link", { name: "Ana Torres" }).click();
  await expect(page.getByTestId("calls-count")).toBeVisible();
  await smoothScrollTo(page, page.getByText("Average by category"), 110);
  await shot(page, "teacher-progress.png");
  await teacher.close();

  const admin = await browser.newContext({ baseURL });
  const adminPage = await admin.newPage();
  await adminPage.goto("/login");
  await adminPage.getByLabel("Username").fill("admin");
  await adminPage.getByLabel("Password").fill(E2E_ADMIN_PASSWORD);
  await adminPage.getByRole("button", { name: "Log in" }).click();
  await expect(adminPage).toHaveURL(/\/admin/);
  await smoothScrollTo(adminPage, adminPage.getByText("AI cost by academy and month"), 160);
  await shot(adminPage, "admin-costs.png");
  await admin.close();
});

test("mobile screen", async ({ browser, baseURL }) => {
  const storageState = await signedInState(browser, baseURL!, "bruno.demo");
  const context = await browser.newContext({
    baseURL,
    storageState,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  await page.goto("/play");
  await page.getByTestId("scenario-telecom-address-change").getByRole("button", { name: "Start call" }).click();
  await expect(page.getByTestId("call-connected")).toBeVisible();
  await sayInCall(page, "Thank you for calling SkyLink Mobile, my name is Bruno. How can I help you?");
  await sayInCall(page, "Can I have your account number, please?");
  await shot(page, "mobile-call.png");
  await context.close();
});
