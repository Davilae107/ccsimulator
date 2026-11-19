import { expect, type Browser, type Locator, type Page } from "@playwright/test";

export const DEMO_PASSWORD = "Demo-pass-2026";
export const OUT = "public/media";
export const VIDEO_SIZE = { width: 1280, height: 720 };

/** Logs in through the form and returns the session so recorded contexts start signed in. */
export async function signedInState(browser: Browser, baseURL: string, username: string) {
  const context = await browser.newContext({ baseURL });
  const page = await context.newPage();
  await page.goto("/login");
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
  const state = await context.storageState();
  await context.close();
  return state;
}

/** Draws a visible cursor, because Playwright videos don't show the real one. */
export const CURSOR_SCRIPT = `
  window.addEventListener("DOMContentLoaded", () => {
    const dot = document.createElement("div");
    dot.id = "media-cursor";
    Object.assign(dot.style, {
      position: "fixed", left: "0", top: "0", width: "22px", height: "22px", margin: "-11px 0 0 -11px",
      borderRadius: "50%", background: "rgba(49,86,214,0.35)", border: "2px solid rgba(49,86,214,0.9)",
      pointerEvents: "none", zIndex: "2147483647", transition: "transform 0.12s ease, background 0.12s ease",
    });
    document.body.appendChild(dot);
    window.addEventListener("mousemove", (e) => { dot.style.left = e.clientX + "px"; dot.style.top = e.clientY + "px"; }, true);
    window.addEventListener("mousedown", () => { dot.style.transform = "scale(0.7)"; dot.style.background = "rgba(49,86,214,0.7)"; }, true);
    window.addEventListener("mouseup", () => { dot.style.transform = "scale(1)"; dot.style.background = "rgba(49,86,214,0.35)"; }, true);
  });
`;

/** Moves the mouse smoothly to the element and clicks it, so viewers can follow along. */
export async function glideClick(page: Page, locator: Locator) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  if (!box) throw new Error("Element not visible");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 25 });
  await page.waitForTimeout(250);
  await locator.click();
}

/** Scrolls so the element sits below the sticky header (about 100 px tall). */
export async function smoothScrollTo(page: Page, locator: Locator, offset = 125) {
  await locator.evaluate((el, off) => {
    const top = el.getBoundingClientRect().top + window.scrollY - off;
    window.scrollTo({ top, behavior: "smooth" });
  }, offset);
  await page.waitForTimeout(1300);
}

/** Types like a person, sends the message and waits for the whole customer reply. */
export async function sayInCall(page: Page, text: string, typingDelay = 0) {
  const replies = page.locator('[data-role="customer"]');
  const before = await replies.count();
  const input = page.getByLabel("Your message");
  if (typingDelay > 0) {
    await input.click();
    await input.pressSequentially(text, { delay: typingDelay });
    await page.waitForTimeout(300);
    await glideClick(page, page.getByRole("button", { name: "Send" }));
  } else {
    await input.fill(text);
    await page.getByRole("button", { name: "Send" }).click();
  }
  await expect(replies).toHaveCount(before + 1);
  await expect(page.getByText("Customer is speaking…")).toHaveCount(0);
  await expect(replies.last()).not.toBeEmpty();
}

/** Waits for images, fonts and animations to settle before a screenshot. */
export async function settle(page: Page, ms = 600) {
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(ms);
}
