import { execSync } from "node:child_process";
import { PrismaPg } from "@prisma/adapter-pg";
import { Client } from "pg";
import { PrismaClient } from "../../src/generated/prisma/client";
import { seedCatalog, seedGeneralAcademy, seedUser } from "../../prisma/seed-data";

export const DEFAULT_TEST_DATABASE_URL = "postgresql://ccsim:ccsim@localhost:5432/ccsim_test";

/**
 * Drops and recreates the schema of the test database, then applies the migrations
 * and loads the scenarios and badges. Refuses any database not named "*_test".
 */
export async function resetTestDatabase(url: string): Promise<void> {
  const dbName = new URL(url).pathname.replace(/^\//, "");
  if (!dbName.endsWith("_test")) {
    throw new Error(`Refusing to reset "${dbName}": the test database name must end with "_test".`);
  }
  const client = new Client({ connectionString: url });
  try {
    await client.connect();
  } catch (error) {
    throw new Error(
      `Cannot connect to the test database (${dbName}). Start it with "docker compose up -d". ${String(error)}`,
    );
  }
  await client.query("DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;");
  await client.end();

  execSync("npx prisma migrate deploy", {
    stdio: "pipe",
    env: { ...process.env, DATABASE_URL: url, DATABASE_URL_UNPOOLED: url },
  });

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  try {
    await seedCatalog(prisma);
  } finally {
    await prisma.$disconnect();
  }
}

/** Base data for the end-to-end tests: General academy, super admin and a student invitation code. */
export async function seedE2E(url: string, options: { adminPassword: string; inviteCode: string }) {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  try {
    const general = await seedGeneralAcademy(prisma);
    const admin = await seedUser(prisma, {
      username: "admin",
      password: options.adminPassword,
      displayName: "Super Admin",
      role: "super_admin",
      academyId: general.id,
    });
    await prisma.inviteCode.create({
      data: { code: options.inviteCode, academyId: general.id, role: "student", maxUses: 100, createdById: admin.id },
    });
  } finally {
    await prisma.$disconnect();
  }
}
