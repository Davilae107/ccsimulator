import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { computeOverallScore } from "../src/lib/game/scoring";
import { monthRange, weekRange } from "../src/lib/game/dates";
import { seedCatalog, seedUser } from "./seed-data";

// Demo data for the task demos (docs/requisitos.md section 10):
// - "Academia Demo" with a teacher and 5 students with XP in different periods (task 9)
// - ana.demo has 4 evaluated calls where grammar improves (task 11)
// - junior.demo has 480 XP: one good call unlocks level 2 (task 8)
// Every run deletes and recreates the users whose username ends in ".demo".

const TZ = "America/Bogota";
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

async function main() {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });
  const password = process.env.DEMO_PASSWORD ?? "Demo-pass-2026";
  const now = new Date();

  try {
    await seedCatalog(prisma);
    await prisma.user.deleteMany({ where: { username: { endsWith: ".demo" } } });

    const academy = await prisma.academy.upsert({
      where: { slug: "academia-demo" },
      create: { name: "Academia Demo", slug: "academia-demo", timezone: TZ, dailyCallLimit: 10 },
      update: { active: true },
    });

    await seedUser(prisma, {
      username: "profe.demo",
      password,
      displayName: "Profe Demo",
      role: "teacher",
      academyId: academy.id,
    });

    const week = weekRange(now, TZ);
    const month = monthRange(now, TZ);
    const inWeek = new Date(Math.max(week.start.getTime() + HOUR, now.getTime() - HOUR));
    const inMonthBeforeWeek = month.start < week.start ? new Date(month.start.getTime() + HOUR) : null;
    const older = new Date(month.start.getTime() - 20 * DAY);

    const players = [
      { username: "ana.demo", name: "Ana Torres", week: 420, month: 300, older: 900 },
      { username: "bruno.demo", name: "Bruno Díaz", week: 510, month: 0, older: 200 },
      { username: "carla.demo", name: "Carla Méndez", week: 150, month: 700, older: 1800 },
      { username: "david.demo", name: "David Ruiz", week: 150, month: 50, older: 0 },
      { username: "junior.demo", name: "Julia Pérez", week: 80, month: 100, older: 300 },
    ];

    for (const p of players) {
      const user = await seedUser(prisma, {
        username: p.username,
        password,
        displayName: p.name,
        role: "student",
        academyId: academy.id,
      });
      const events = [
        { amount: p.week, createdAt: inWeek },
        // Without a "this month, before this week" slot, that XP moves to an older month.
        { amount: p.month, createdAt: inMonthBeforeWeek ?? older },
        { amount: p.older, createdAt: older },
      ].filter((e) => e.amount > 0);
      await prisma.xpEvent.createMany({
        data: events.map((e) => ({ ...e, userId: user.id, academyId: academy.id, source: "call" as const })),
      });
      const total = events.reduce((a, e) => a + e.amount, 0);
      await prisma.user.update({ where: { id: user.id }, data: { xpTotal: total, coins: Math.floor(total / 12) } });
    }

    // Ana improves her grammar over 4 calls.
    const ana = await prisma.user.findUniqueOrThrow({ where: { username: "ana.demo" } });
    const progression = [
      { grammar: 52, vocabulary: 60, empathy: 70, protocol: 50, resolution: 65 },
      { grammar: 63, vocabulary: 66, empathy: 72, protocol: 75, resolution: 70 },
      { grammar: 75, vocabulary: 71, empathy: 78, protocol: 75, resolution: 80 },
      { grammar: 86, vocabulary: 78, empathy: 82, protocol: 100, resolution: 85 },
    ];
    for (const [i, scores] of progression.entries()) {
      const startedAt = new Date(now.getTime() - (progression.length - i) * DAY);
      const call = await prisma.call.create({
        data: {
          userId: ana.id,
          academyId: academy.id,
          scenarioId: i % 2 === 0 ? "telecom-address-change" : "banking-balance-inquiry",
          status: "completed",
          startedAt,
          endedAt: new Date(startedAt.getTime() + 6 * 60_000),
          lastActivityAt: new Date(startedAt.getTime() + 6 * 60_000),
          agentTurns: 6,
          tokensIn: 24_000,
          tokensOut: 2_800,
          costUsd: 0.031,
          messages: {
            create: [
              { seq: 1, role: "agent", content: "Thank you for calling, my name is Ana. How can I help you?" },
              { seq: 2, role: "customer", content: "Hi, I need to update my address." },
              {
                seq: 3,
                role: "agent",
                content: i < 2 ? "Sure, I will check you account." : "Sure, I will check your account.",
              },
              { seq: 4, role: "customer", content: "Thank you." },
            ],
          },
        },
      });
      await prisma.evaluation.create({
        data: {
          callId: call.id,
          scores,
          overallScore: computeOverallScore(scores),
          corrections:
            i < 2
              ? [
                  {
                    original: "Sure, I will check you account.",
                    corrected: "Sure, I will check your account.",
                    category: "grammar",
                    explanation: "Use the possessive 'your' before a noun.",
                  },
                ]
              : [],
          betterPhrases: [],
          protocolChecklist: { greeting: true, identityVerification: i > 0, summary: i > 1, closing: i > 2 },
          strengths: ["Friendly greeting."],
          improvements: i > 2 ? ["Keep it up!"] : ["Verify the customer's identity before making changes."],
          summaryEn: `Demo evaluation ${i + 1}. Your grammar is improving.`,
          model: "demo",
          rewardedAt: startedAt,
          createdAt: startedAt,
        },
      });
    }
    await prisma.user.update({
      where: { id: ana.id },
      data: {
        currentStreak: 4,
        lastPlayedOn: new Date(`${new Date(now.getTime() - DAY).toISOString().slice(0, 10)}T00:00:00.000Z`),
      },
    });

    console.log('Demo data ready in "Academia Demo".');
    console.log(`  Teacher: profe.demo  · Students: ${players.map((p) => p.username).join(", ")}`);
    console.log(`  Password for all demo users: ${process.env.DEMO_PASSWORD ? "(DEMO_PASSWORD)" : password}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
