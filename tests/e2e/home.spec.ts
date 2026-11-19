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
