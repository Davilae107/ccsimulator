import { config as loadEnv } from "dotenv";
import { defineConfig, devices } from "@playwright/test";

loadEnv({ quiet: true });

// `npm run media` regenerates the screenshots and videos in public/media.
// It uses the test database with demo data and the mock AI, so it costs nothing.

const port = 3300;
const testDatabaseUrl = process.env.TEST_DATABASE_URL ?? "postgresql://ccsim:ccsim@localhost:5432/ccsim_test";

export default defineConfig({
  testDir: "./tests/media",
  testMatch: /.*\.media\.ts/,
  fullyParallel: false,
  workers: 1,
  timeout: 10 * 60_000,
  expect: { timeout: 45_000 },
  reporter: [["list"]],
  globalSetup: "./tests/media/global-setup.ts",
  use: {
    baseURL: `http://localhost:${port}`,
    ...devices["Desktop Chrome"],
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    colorScheme: "light",
    reducedMotion: "no-preference",
    // Lets WebGL fall back to software rendering in headless Chromium, so Three.js works.
    launchOptions: { args: ["--enable-unsafe-swiftshader"] },
  },
  webServer: {
    command: `npm run build && npx next start --port ${port}`,
    url: `http://localhost:${port}`,
    timeout: 300_000,
    reuseExistingServer: false,
    stdout: "pipe",
    stderr: "pipe",
    env: {
      DATABASE_URL: testDatabaseUrl,
      AI_PROVIDER: "mock",
      BETTER_AUTH_URL: `http://localhost:${port}`,
      BETTER_AUTH_SECRET: "media-secret-0123456789-abcdefghijklmnopqrstuvwxyz",
      AUTH_RATE_LIMIT: "false",
    },
  },
});
