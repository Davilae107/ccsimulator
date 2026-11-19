import { lockUser, type Tx } from "@/lib/db";
import { badgesToAward, type BadgeContext } from "@/lib/game/badges";
import {
  dateOnlyToString,
  localDateString,
  previousWeekRange,
  startOfLocalDay,
  stringToDateOnly,
} from "@/lib/game/dates";
import { didRankUp } from "@/lib/game/ranks";
import { nextStreak } from "@/lib/game/streak";
import { computeCallRewards } from "@/lib/game/xp";
import { personaSchema } from "@/lib/scenarios/types";
import { getLeaderboardRows } from "./leaderboard";

export type RewardsSummary = {
  xp: number;
  callXp: number;
  dailyBonusXp: number;
  badgeXp: number;
  coins: number;
  streak: number;
  rankUp: { from: string; to: string } | null;
  badges: { code: string; name: string; icon: string }[];
};

function isAngry(persona: unknown): boolean {
  const parsed = personaSchema.safeParse(persona);
  return parsed.success && parsed.data.mood === "angry";
}

/** Builds the stats snapshot the badge rules need (task 10). */
async function buildBadgeContext(
  tx: Tx,
  params: {
    userId: string;
    academyId: string;
    timeZone: string;
    currentStreak: number;
    lastCall: BadgeContext["lastCall"];
    now: Date;
  },
): Promise<BadgeContext> {
  const evaluated = await tx.call.findMany({
    where: { userId: params.userId, status: "completed", evaluation: { isNot: null } },
    select: {
      scenario: { select: { industry: true, persona: true } },
      evaluation: { select: { overallScore: true } },
    },
  });

  const previousWeek = await getLeaderboardRows({
    range: previousWeekRange(params.now, params.timeZone),
    academyId: params.academyId,
    db: tx,
  });
  const position = previousWeek.find((r) => r.userId === params.userId)?.position ?? null;

  return {
    evaluatedCalls: evaluated.length,
    currentStreak: params.currentStreak,
    distinctIndustries: new Set(evaluated.map((c) => c.scenario.industry)).size,
    angryHighScoreCalls: evaluated.filter((c) => isAngry(c.scenario.persona) && (c.evaluation?.overallScore ?? 0) >= 80)
      .length,
    lastCall: params.lastCall,
    previousWeekAcademyPosition: position,
  };
}

/**
 * Grants XP, coins, streak and badges for one evaluation, inside the caller's
 * transaction (task 8). Running it twice for the same evaluation does nothing.
 */
export async function grantRewardsForEvaluation(
  tx: Tx,
  params: { evaluationId: string; now: Date },
): Promise<RewardsSummary | null> {
  const { evaluationId, now } = params;

  // Claim the evaluation first: only one caller can flip rewardedAt from null.
  const claimed = await tx.evaluation.updateMany({
    where: { id: evaluationId, rewardedAt: null },
    data: { rewardedAt: now },
  });
  if (claimed.count === 0) return null;

  const evaluation = await tx.evaluation.findUniqueOrThrow({
    where: { id: evaluationId },
    include: { call: { include: { scenario: true } } },
  });
  const { call } = evaluation;

  await lockUser(tx, call.userId);
  const user = await tx.user.findUniqueOrThrow({ where: { id: call.userId }, include: { academy: true } });
  const timeZone = user.academy.timezone;
  const today = localDateString(now, timeZone);

  const bonusesToday = await tx.xpEvent.count({
    where: { userId: user.id, source: "streak", createdAt: { gte: startOfLocalDay(now, timeZone) } },
  });
  const rewards = computeCallRewards({
    score: evaluation.overallScore,
    difficulty: call.scenario.difficulty,
    agentTurns: call.agentTurns,
    isFirstRewardedCallOfDay: bonusesToday === 0,
  });

  const xpEvents: { amount: number; source: "call" | "streak" | "badge" }[] = [];
  if (rewards.callXp > 0) xpEvents.push({ amount: rewards.callXp, source: "call" });
  if (rewards.dailyBonusXp > 0) xpEvents.push({ amount: rewards.dailyBonusXp, source: "streak" });

  const streak = nextStreak({
    lastPlayedOn: dateOnlyToString(user.lastPlayedOn),
    currentStreak: user.currentStreak,
    today,
  });

  const corrections = Array.isArray(evaluation.corrections) ? (evaluation.corrections as { category?: string }[]) : [];
  const context = await buildBadgeContext(tx, {
    userId: user.id,
    academyId: user.academyId,
    timeZone,
    currentStreak: streak.currentStreak,
    lastCall: {
      agentTurns: call.agentTurns,
      grammarCorrections: corrections.filter((c) => c.category === "grammar").length,
    },
    now,
  });

  const earned = await tx.userBadge.findMany({
    where: { userId: user.id },
    select: { badge: { select: { code: true } } },
  });
  const newBadgeDefs = badgesToAward(
    context,
    earned.map((e) => e.badge.code),
  );
  const badgeRows = newBadgeDefs.length
    ? await tx.badge.findMany({ where: { code: { in: newBadgeDefs.map((b) => b.code) } } })
    : [];

  let badgeXp = 0;
  let badgeCoins = 0;
  const awarded: RewardsSummary["badges"] = [];
  for (const badge of badgeRows) {
    const created = await tx.userBadge.createMany({
      data: [{ userId: user.id, badgeId: badge.id, earnedAt: now }],
      skipDuplicates: true,
    });
    if (created.count === 0) continue;
    badgeXp += badge.xpReward;
    badgeCoins += badge.coinReward;
    if (badge.xpReward > 0) xpEvents.push({ amount: badge.xpReward, source: "badge" });
    awarded.push({ code: badge.code, name: badge.name, icon: badge.icon });
  }

  if (xpEvents.length) {
    await tx.xpEvent.createMany({
      data: xpEvents.map((e) => ({
        userId: user.id,
        academyId: user.academyId,
        amount: e.amount,
        source: e.source,
        callId: call.id,
        createdAt: now,
      })),
    });
  }

  const totalXp = rewards.totalXp + badgeXp;
  const totalCoins = rewards.coins + badgeCoins;
  await tx.user.update({
    where: { id: user.id },
    data: {
      xpTotal: { increment: totalXp },
      coins: { increment: totalCoins },
      currentStreak: streak.currentStreak,
      lastPlayedOn: stringToDateOnly(streak.lastPlayedOn),
    },
  });

  const rankUp = didRankUp(user.xpTotal, user.xpTotal + totalXp);
  const notifications = [
    ...(rankUp
      ? [
          {
            type: "rank_up" as const,
            title: `New rank: ${rankUp.to}!`,
            body: `You moved up from ${rankUp.from} to ${rankUp.to}.`,
          },
        ]
      : []),
    ...awarded.map((b) => ({
      type: "badge" as const,
      title: `${b.icon} Badge earned: ${b.name}`,
      body: newBadgeDefs.find((d) => d.code === b.code)?.description ?? "",
    })),
  ];
  if (notifications.length) {
    await tx.notification.createMany({
      data: notifications.map((n) => ({ ...n, userId: user.id, createdAt: now })),
    });
  }

  const summary: RewardsSummary = {
    xp: totalXp,
    callXp: rewards.callXp,
    dailyBonusXp: rewards.dailyBonusXp,
    badgeXp,
    coins: totalCoins,
    streak: streak.currentStreak,
    rankUp,
    badges: awarded,
  };
  await tx.evaluation.update({ where: { id: evaluationId }, data: { rewards: summary } });
  return summary;
}
