import { execSync } from "node:child_process";
import { E2E_ADMIN_PASSWORD, E2E_INVITE_CODE } from "./fixtures";

// The generated Prisma client is ESM-only and Playwright loads this file as CommonJS,
// so the database reset runs in a tsx child process.
export default function globalSetup() {
  execSync("npx tsx tests/support/reset-e2e-db.ts", {
    stdio: "inherit",
    env: { ...process.env, E2E_ADMIN_PASSWORD, E2E_INVITE_CODE },
  });
}
