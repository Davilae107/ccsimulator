import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { zonedTimeToUtc } from "@/lib/game/dates";
import { getLeaderboard } from "@/lib/services/leaderboard";
import { getStudentProgress } from "@/lib/services/management";
import { actorOf, createAcademy, createEndedCall, createUser } from "./helpers";

afterAll(async () => {
  await prisma.$disconnect();
});

async function xp(userId: string, academyId: string, amount: number, createdAt: Date) {
  await prisma.xpEvent.create({ data: { userId, academyId, amount, source: "call", createdAt } });
}

describe("rankings (task 9)", () => {
  const TZ = "America/Bogota";
  // Week of Monday Nov 16 2026 in Bogota.
  const midWeek = zonedTimeToUtc(2026, 11, 18, TZ, 12, 0);
  const sunday2359 = zonedTimeToUtc(2026, 11, 22, TZ, 23, 59);
  const monday0000 = zonedTimeToUtc(2026, 11, 23, TZ, 0, 0);

  it("counts Sunday 23:59 in the week and Monday 00:00 in the next one", async () => {
    const academy = await createAcademy({ timezone: TZ });
    const sunday = await createUser({ academyId: academy.id });
    const monday = await createUser({ academyId: academy.id });
    await xp(sunday.id, academy.id, 100, sunday2359);
    await xp(monday.id, academy.id, 100, monday0000);

    const thisWeek = await getLeaderboard({
      viewer: sunday,
      scope: "academy",
      period: "weekly",
      timeZone: TZ,
      now: midWeek,
    });
    expect(thisWeek.entries.map((e) => e.userId)).toEqual([sunday.id]);

    const nextWeek = await getLeaderboard({
      viewer: sunday,
      scope: "academy",
      period: "weekly",
      timeZone: TZ,
      now: zonedTimeToUtc(2026, 11, 24, TZ, 9, 0),
    });
    expect(nextWeek.entries.map((e) => e.userId)).toEqual([monday.id]);
    expect(nextWeek.me).toBeNull();

    const allTime = await getLeaderboard({
      viewer: sunday,
      scope: "academy",
      period: "all",
      timeZone: TZ,
      now: midWeek,
    });
    expect(allTime.entries).toHaveLength(2);
  });

  it("does not show other academies in the academy ranking, but does in the global one", async () => {
    const a = await createAcademy({ timezone: TZ });
    const b = await createAcademy({ timezone: TZ });
    const inA = await createUser({ academyId: a.id });
    const inB = await createUser({ academyId: b.id });
    await xp(inA.id, a.id, 50, midWeek);
    await xp(inB.id, b.id, 80, midWeek);

    const academy = await getLeaderboard({
      viewer: inA,
      scope: "academy",
      period: "weekly",
      timeZone: TZ,
      now: midWeek,
    });
    expect(academy.entries.map((e) => e.userId)).toEqual([inA.id]);

    const global = await getLeaderboard({
      viewer: inA,
      scope: "global",
      period: "weekly",
      timeZone: TZ,
      now: midWeek,
      limit: 1000,
    });
    const ids = global.entries.map((e) => e.userId);
    expect(ids).toEqual(expect.arrayContaining([inA.id, inB.id]));
    expect(ids.indexOf(inB.id)).toBeLessThan(ids.indexOf(inA.id));
    expect(global.me?.isMe).toBe(true);
  });

  it("breaks ties by who reached the total first", async () => {
    const academy = await createAcademy({ timezone: TZ });
    const early = await createUser({ academyId: academy.id });
    const late = await createUser({ academyId: academy.id });
    await xp(late.id, academy.id, 60, zonedTimeToUtc(2026, 11, 17, TZ, 8, 0));
    await xp(late.id, academy.id, 40, zonedTimeToUtc(2026, 11, 20, TZ, 8, 0));
    await xp(early.id, academy.id, 100, zonedTimeToUtc(2026, 11, 18, TZ, 8, 0));

    const board = await getLeaderboard({
      viewer: late,
      scope: "academy",
      period: "weekly",
      timeZone: TZ,
      now: midWeek,
    });
    expect(board.entries.map((e) => [e.userId, e.total, e.position])).toEqual([
      [early.id, 100, 1],
      [late.id, 100, 2],
    ]);
  });

  it("hides deactivated players", async () => {
    const academy = await createAcademy({ timezone: TZ });
    const active = await createUser({ academyId: academy.id });
    const gone = await createUser({ academyId: academy.id });
    await xp(active.id, academy.id, 10, midWeek);
    await xp(gone.id, academy.id, 999, midWeek);
    await prisma.user.update({ where: { id: gone.id }, data: { active: false } });
    const board = await getLeaderboard({
      viewer: active,
      scope: "academy",
      period: "weekly",
      timeZone: TZ,
      now: midWeek,
    });
    expect(board.entries.map((e) => e.userId)).toEqual([active.id]);
  });
});

describe("teacher progress panel (task 11)", () => {
  it("shows the number of calls, averages per category and the evolution", async () => {
    const academy = await createAcademy();
    const teacher = await createUser({ academyId: academy.id, role: "teacher" });
    const student = await createUser({ academyId: academy.id });
    const grammar = [50, 65, 80];
    for (const [i, g] of grammar.entries()) {
      const call = await createEndedCall({
        userId: student.id,
        academyId: academy.id,
        startedAt: new Date(Date.now() - (3 - i) * 86_400_000),
      });
      await prisma.call.update({ where: { id: call.id }, data: { status: "completed" } });
      await prisma.evaluation.create({
        data: {
          callId: call.id,
          scores: { grammar: g, vocabulary: 70, empathy: 70, protocol: 70, resolution: 70 },
          overallScore: 60 + i * 5,
          corrections: [],
          betterPhrases: [],
          protocolChecklist: {},
          strengths: [],
          improvements: [],
          summaryEn: "ok",
          model: "mock",
        },
      });
    }
    await createEndedCall({ userId: student.id, academyId: academy.id }); // not evaluated

    const progress = await getStudentProgress(actorOf(teacher), student.id);
    expect(progress.calls).toHaveLength(4);
    expect(progress.averages.count).toBe(3);
    expect(progress.averages.categories.grammar).toBe(65);
    expect(progress.averages.categories.vocabulary).toBe(70);
    expect(progress.averages.overall).toBe(65);
    expect(progress.series.map((p) => p.scores.grammar)).toEqual([50, 65, 80]);
  });
});
