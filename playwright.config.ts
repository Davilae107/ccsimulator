import { config as loadEnv } from "dotenv";
import { defineConfig, devices } from "@playwright/test";

loadEnv({ quiet: true });

// Local runs start the app on port 3100 against the test database with the mock AI,
// so the tests cost nothing. Set E2E_BASE_URL to run against a deployed URL instead
// (for example a Vercel preview, task 4); then E2E_INVITE_CODE must be a valid code there.

const externalBaseUrl = process.env.E2E_BASE_URL;
const port = 3100;
const testDatabaseUrl = process.env.TEST_DATABASE_URL ?? "postgresql://ccsim:ccsim@localhost:5432/ccsim_test";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [["list"]],
  globalSetup: externalBaseUrl ? undefined : "./tests/e2e/global-setup.ts",
  use: {
    baseURL: externalBaseUrl ?? `http://localhost:${port}`,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: externalBaseUrl
    ? undefined
    : {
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
          BETTER_AUTH_SECRET: "e2e-secret-0123456789-abcdefghijklmnopqrstuvwxyz",
          AUTH_RATE_LIMIT: "false",
        },
      },
});
