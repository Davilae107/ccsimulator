import type { PrismaClient } from "../src/generated/prisma/client";
import { BADGE_DEFINITIONS } from "../src/lib/game/badges";
import { SCENARIOS } from "../src/lib/scenarios/data";
import { hashPassword, syntheticEmail } from "../src/lib/passwords";

// Shared by the seed script and the test setup.

export const GENERAL_ACADEMY_SLUG = "general";

export async function seedCatalog(prisma: PrismaClient) {
  for (const scenario of SCENARIOS) {
    const { id, ...data } = scenario;
    await prisma.scenario.upsert({ where: { id }, create: { id, ...data }, update: data });
  }
  for (const badge of BADGE_DEFINITIONS) {
    const { code, name, description, icon, xpReward, coinReward } = badge;
    await prisma.badge.upsert({
      where: { code },
      create: { code, name, description, icon, xpReward, coinReward },
      update: { name, description, icon, xpReward, coinReward },
    });
  }
}

export async function seedGeneralAcademy(prisma: PrismaClient) {
  return prisma.academy.upsert({
    where: { slug: GENERAL_ACADEMY_SLUG },
    create: { name: "General", slug: GENERAL_ACADEMY_SLUG, isGeneral: true, timezone: "America/Bogota" },
    update: { isGeneral: true, active: true },
  });
}

export async function seedUser(
  prisma: PrismaClient,
  input: {
    username: string;
    password: string;
    displayName: string;
    role: "super_admin" | "teacher" | "student";
    academyId: string;
    xpTotal?: number;
  },
) {
  const username = input.username.toLowerCase();
  const user = await prisma.user.upsert({
    where: { username },
    create: {
      username,
      displayName: input.displayName,
      email: syntheticEmail(username),
      role: input.role,
      academyId: input.academyId,
      xpTotal: input.xpTotal ?? 0,
    },
    update: { role: input.role, academyId: input.academyId, active: true },
  });
  const hash = await hashPassword(input.password);
  const account = await prisma.account.findFirst({ where: { userId: user.id, providerId: "credential" } });
  if (account) {
    await prisma.account.update({ where: { id: account.id }, data: { password: hash } });
  } else {
    await prisma.account.create({
      data: { userId: user.id, accountId: user.id, providerId: "credential", password: hash },
    });
  }
  return user;
}
