import { expect, test } from "@playwright/test";
import { E2E_ADMIN_PASSWORD, login, logout, register, say, uniqueName } from "./fixtures";

// Task 12: invitation, registration, call, evaluation, translation, XP and ranking,
// plus the teacher's password reset (task 3) and the admin cost panel (RF-28).

test.describe.configure({ mode: "serial" });

const academyName = `Academia Demo ${Date.now().toString(36)}`;
const academySlug = uniqueName("demo-");
const teacher = { username: uniqueName("teacher"), displayName: "Profe Carla", password: "Teacher-pass-2026" };
const student = { username: uniqueName("agent"), displayName: "Diego Ramos", password: "Student-pass-2026" };
let teacherCode = "";
let studentCode = "";

test("super admin creates an academy and a teacher invitation", async ({ page }) => {
  await login(page, "admin", E2E_ADMIN_PASSWORD);
  await expect(page).toHaveURL(/\/admin/);

  await page.getByLabel("Name", { exact: true }).fill(academyName);
  await page.getByLabel("Slug").fill(academySlug);
  await page.getByLabel("Daily call limit").fill("5");
  await page.getByRole("button", { name: "Create academy" }).click();
  const row = page.getByTestId(`academy-${academySlug}`);
  await expect(row).toBeVisible();

  await row.getByRole("link", { name: "Users & codes" }).click();
  await expect(page.getByRole("heading", { name: academyName })).toBeVisible();
  await page.getByLabel("Role").selectOption("teacher");
  await page.getByRole("button", { name: "Generate code" }).click();
  teacherCode = (await page.getByTestId("new-invite-code").textContent()) ?? "";
  expect(teacherCode).toMatch(/^CC-/);
  await logout(page);
});

test("the teacher registers and invites a student", async ({ page }) => {
  await register(page, { code: teacherCode, ...teacher });
  await expect(page).toHaveURL(/\/teacher/);
  await expect(page.getByRole("heading", { name: academyName })).toBeVisible();
  await expect(page.getByLabel("Role")).toHaveCount(0); // teachers can only invite students

  await page.getByRole("button", { name: "Generate code" }).click();
  studentCode = (await page.getByTestId("new-invite-code").textContent()) ?? "";
  expect(studentCode).toMatch(/^CC-/);

  // Students can't open the teacher or admin panels.
  await logout(page);
});

test("the student takes a call, gets evaluated, translates the feedback and earns XP", async ({ page }) => {
  test.setTimeout(120_000);
  await register(page, { code: studentCode, ...student });
  await expect(page).toHaveURL(/\/dashboard/);

  await page.goto("/teacher");
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/dashboard/);

  await page.getByRole("link", { name: "Play" }).click();
  await expect(page.getByTestId("level-2")).toContainText("Unlocks at Junior Agent");
  await page.getByTestId("scenario-telecom-address-change").getByRole("button", { name: "Start call" }).click();

  await expect(page.getByTestId("call-connected")).toBeVisible();
  await say(page, "Thank you for calling SkyLink Mobile, my name is Diego. How can i help you today?");
  await say(page, "Sorry for the problem. Can I have your account number and date of birth to verify your identity?");
  await say(page, "Thank you. What is your new address?");
  await say(page, "Just to confirm, your new address is 145 Oak Avenue, Apartment 12B.");
  await say(page, "Is there anything else I can help you with?");
  await expect(page.getByTestId("turn-counter")).toHaveText("5/20 messages");

  await page.getByRole("button", { name: "End call" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "End call" }).click();

  await expect(page).toHaveURL(/\/call\/[^/]+\/results/, { timeout: 30_000 });
  await expect(page.getByTestId("overall-score")).toHaveText(/^\d+$/);
  await expect(page.getByTestId("corrections")).toContainText("How can I help you today?");
  await expect(page.getByTestId("protocol-closing")).toHaveAttribute("data-done", "true");
  await expect(page.getByTestId("rewards")).toContainText("Badge: First Call");
  await expect(page.getByTestId("transcript")).toContainText("Is there anything else I can help you with?");

  // Spanish translation, then back to English.
  await page.getByRole("button", { name: "Traducir al español" }).click();
  await expect(page.getByTestId("summary")).toContainText("Saludaste al cliente");
  await expect(page.getByRole("heading", { name: "Tu retroalimentación" })).toBeVisible();
  await page.getByRole("tab", { name: "English" }).click();
  await expect(page.getByTestId("summary")).toContainText("You greeted the customer");

  // XP in the top bar and on the leaderboard.
  const xpText = (await page.getByTestId("xp-gained").textContent()) ?? "";
  const gained = Number(xpText.replace(/[^\d]/g, ""));
  expect(gained).toBeGreaterThan(25);
  await page.reload();
  await expect(page.getByTestId("player-xp")).toHaveText(`${gained} XP`);

  await page.getByRole("link", { name: "Leaderboard" }).click();
  const me = page.locator('[data-testid="leaderboard"] tr[data-me="true"]');
  await expect(me).toContainText(student.displayName);
  await expect(me).toContainText(String(gained));

  await page.getByRole("link", { name: "Profile" }).click();
  await expect(page.getByTestId("badge-first_call")).toHaveAttribute("data-earned", "true");
  await expect(page.getByTestId("profile-streak")).toHaveText("1 day");
  await logout(page);
});

test("the teacher sees the student's progress and resets their password", async ({ page }) => {
  await login(page, teacher.username, teacher.password);
  await expect(page).toHaveURL(/\/teacher/);
  const row = page.getByTestId(`student-${student.username}`);
  await expect(row).toContainText("1"); // one completed call

  await row.getByRole("link", { name: student.displayName }).click();
  await expect(page.getByTestId("calls-count")).toHaveText("1");
  await expect(page.getByTestId("average-overall")).toHaveText(/^\d+(\.\d)?$/);
  await page.getByRole("link", { name: "Change the billing address" }).click();
  await expect(page.getByTestId("transcript")).toBeVisible();

  await page.goto("/teacher");
  await page
    .getByTestId(`student-${student.username}`)
    .getByRole("button", { name: /Reset password/ })
    .click();
  const temporary = (await page.getByTestId("temporary-password").textContent()) ?? "";
  expect(temporary).toMatch(/^Tmp-/);
  await page.getByRole("button", { name: "Done" }).click();
  await logout(page);

  await login(page, student.username, student.password);
  await expect(page.getByText("Wrong username or password.")).toBeVisible();

  await login(page, student.username, temporary);
  await expect(page).toHaveURL(/\/change-password/);
  await page.goto("/play");
  await expect(page).toHaveURL(/\/change-password/);
  await page.getByLabel("Temporary password").fill(temporary);
  await page.getByLabel("New password", { exact: true }).fill("Brand-new-pass-1");
  await page.getByLabel("Confirm new password").fill("Brand-new-pass-1");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await logout(page);
});

test("the super admin sees the cost of the calls", async ({ page }) => {
  await login(page, "admin", E2E_ADMIN_PASSWORD);
  await expect(page).toHaveURL(/\/admin/);
  const costs = page.getByTestId("cost-table");
  await expect(costs).toContainText(academyName);
  await expect(costs).toContainText("$");
});
