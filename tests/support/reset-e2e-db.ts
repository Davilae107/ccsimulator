// Run with tsx: prepares the test database for the Playwright tests.
import { DEFAULT_TEST_DATABASE_URL, resetTestDatabase, seedE2E } from "./test-db";

async function main() {
  const url = process.env.TEST_DATABASE_URL ?? DEFAULT_TEST_DATABASE_URL;
  await resetTestDatabase(url);
  await seedE2E(url, {
    adminPassword: process.env.E2E_ADMIN_PASSWORD ?? "Admin-E2E-2026",
    inviteCode: process.env.E2E_INVITE_CODE ?? "WELCOME-E2E",
  });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
