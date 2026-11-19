import { prisma } from "@/lib/db";
import { BADGE_DEFINITIONS } from "@/lib/game/badges";
import { dateOnlyToString, localDateString } from "@/lib/game/dates";
import { getRank, maxUnlockedDifficulty } from "@/lib/game/ranks";
import { displayedStreak } from "@/lib/game/streak";
import { countCallsToday } from "@/lib/calls/engine";

export type PlayerStatus = Awaited<ReturnType<typeof getPlayerStatus>>;

/** XP, rank, coins and streak for the top bar and the dashboard. */
export async function getPlayerStatus(
  user: {
    id: string;
    xpTotal: number;
    coins: number;
    currentStreak: number;
    lastPlayedOn: Date | null;
    academy: { timezone: string; dailyCallLimit: number };
  },
  now = new Date(),
) {
  const today = localDateString(now, user.academy.timezone);
  const callsToday = await countCallsToday(user.id, user.academy.timezone, now);
  return {
    xp: user.xpTotal,
    coins: user.coins,
    rank: getRank(user.xpTotal),
    maxDifficulty: maxUnlockedDifficulty(user.xpTotal),
    streak: displayedStreak({
      lastPlayedOn: dateOnlyToString(user.lastPlayedOn),
      currentStreak: user.currentStreak,
      today,
    }),
    callsToday,
    dailyLimit: user.academy.dailyCallLimit,
  };
}

/** Earned and locked badges for the profile page. */
export async function getBadgeShelf(userId: string) {
  const [badges, earned] = await Promise.all([
    prisma.badge.findMany(),
    prisma.userBadge.findMany({ where: { userId }, include: { badge: true } }),
  ]);
  const earnedAt = new Map(earned.map((e) => [e.badge.code, e.earnedAt]));
  const order = new Map(BADGE_DEFINITIONS.map((b, i) => [b.code, i]));
  return badges
    .sort((a, b) => (order.get(a.code) ?? 99) - (order.get(b.code) ?? 99))
    .map((b) => ({ ...b, earnedAt: earnedAt.get(b.code) ?? null }));
}

export async function getUnreadNotifications(userId: string) {
  return prisma.notification.findMany({
    where: { userId, readAt: null },
    orderBy: { createdAt: "asc" },
    take: 10,
  });
}

export async function markNotificationsRead(userId: string, ids: string[]) {
  await prisma.notification.updateMany({
    where: { userId, id: { in: ids }, readAt: null },
    data: { readAt: new Date() },
  });
}
