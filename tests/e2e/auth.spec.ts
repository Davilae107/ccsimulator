import { expect, test } from "@playwright/test";
import { E2E_INVITE_CODE, login, logout, register, uniqueName } from "./fixtures";

test("register with an invitation code, log out and log back in (task 2)", async ({ page }) => {
  const username = uniqueName("student");
  const password = "Student-pass-2026";

  await register(page, { code: E2E_INVITE_CODE, username, displayName: "Laura Gómez", password });
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByRole("heading", { name: "Welcome back, Laura Gómez" })).toBeVisible();

  await logout(page);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/);

  await login(page, username, password);
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByRole("heading", { name: "Welcome back, Laura Gómez" })).toBeVisible();
});

test("shows clear errors for a bad code and a wrong password", async ({ page }) => {
  await register(page, {
    code: "CC-WRONG-CODE0",
    username: uniqueName("x"),
    displayName: "Nobody",
    password: "Whatever-123",
  });
  await expect(page.getByText("This invitation code does not exist.")).toBeVisible();
  await expect(page.getByLabel("Invitation code")).toHaveValue("CC-WRONG-CODE0");

  await login(page, "no_such_user", "Wrong-pass-123");
  await expect(page.getByText("Wrong username or password.")).toBeVisible();
});
