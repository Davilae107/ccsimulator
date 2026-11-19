import { execSync } from "node:child_process";
import { mkdirSync } from "node:fs";

// Fresh test database with the base data and the "Academia Demo" users.
export default function globalSetup() {
  const url = process.env.TEST_DATABASE_URL ?? "postgresql://ccsim:ccsim@localhost:5432/ccsim_test";
  const env = { ...process.env, TEST_DATABASE_URL: url, DATABASE_URL: url };
  execSync("npx tsx tests/support/reset-e2e-db.ts", { stdio: "inherit", env });
  execSync("npx tsx prisma/seed-demo.ts", { stdio: "inherit", env });
  for (const dir of ["screenshots", "videos", "how-it-works"]) {
    mkdirSync(`public/media/${dir}`, { recursive: true });
  }
}
