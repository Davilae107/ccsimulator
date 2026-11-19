import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { seedCatalog, seedGeneralAcademy, seedUser } from "./seed-data";

// Initial data (task 2): the General academy, the super admin (password from the
// environment), a test invitation code, the 10 scenarios and the 8 badges.

async function main() {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });
  try {
    const password = process.env.SUPERADMIN_PASSWORD;
    if (!password || password.length < 8) {
      throw new Error("Set SUPERADMIN_PASSWORD (8+ characters) in .env before seeding.");
    }

    await seedCatalog(prisma);
    const general = await seedGeneralAcademy(prisma);
    const admin = await seedUser(prisma, {
      username: process.env.SUPERADMIN_USERNAME || "admin",
      password,
      displayName: "Super Admin",
      role: "super_admin",
      academyId: general.id,
    });

    const code = (process.env.SEED_TEST_INVITE_CODE || "WELCOME-2026").toUpperCase();
    await prisma.inviteCode.upsert({
      where: { code },
      create: { code, academyId: general.id, role: "student", maxUses: 100, createdById: admin.id },
      update: {},
    });

    console.log(`Seed done. Super admin: "${admin.username}". Test invitation code: ${code}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
