import { expect, type Page } from "@playwright/test";

export const E2E_ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? "Admin-E2E-2026";
export const E2E_INVITE_CODE = process.env.E2E_INVITE_CODE ?? "WELCOME-E2E";

export function uniqueName(prefix: string): string {
  return `${prefix}${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;
}

export async function register(
  page: Page,
  data: { code: string; username: string; displayName: string; password: string },
) {
  await page.goto("/register");
  await page.getByLabel("Invitation code").fill(data.code);
  await page.getByLabel("Username").fill(data.username);
  await page.getByLabel("Display name").fill(data.displayName);
  await page.getByLabel("Password", { exact: true }).fill(data.password);
  await page.getByLabel("Confirm password").fill(data.password);
  await page.getByRole("button", { name: "Create account" }).click();
}

export async function login(page: Page, username: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
}

export async function logout(page: Page) {
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("menuitem", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/login/);
}

/** Sends one agent message and waits until the customer's streamed reply is complete. */
export async function say(page: Page, text: string) {
  const replies = page.locator('[data-role="customer"]');
  const before = await replies.count();
  await page.getByLabel("Your message").fill(text);
  await page.getByRole("button", { name: "Send" }).click();
  await expect(replies).toHaveCount(before + 1);
  await expect(page.getByText("Customer is speaking…")).toHaveCount(0);
  await expect(replies.last()).not.toBeEmpty();
}
