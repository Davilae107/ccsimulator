import { prisma, type Tx } from "@/lib/db";
import { periodRange, type DateRange, type RankingPeriod } from "@/lib/game/dates";
import { rankLeaderboard, type RankedRow } from "@/lib/game/leaderboard";

// Rankings are computed by summing xp_events in the period, so nothing has to be
// reset by a scheduled job (docs/requisitos.md section 7).

export type LeaderboardScope = "academy" | "global";

export async function getLeaderboardRows(params: {
  range: DateRange;
  academyId?: string | null;
  db?: Tx | typeof prisma;
}): Promise<RankedRow[]> {
  const db = params.db ?? prisma;
  const { start, end } = params.range;
  const groups = await db.xpEvent.groupBy({
    by: ["userId"],
    where: {
      ...(params.academyId ? { academyId: params.academyId } : {}),
      ...(start && end ? { createdAt: { gte: start, lt: end } } : {}),
      user: { active: true, role: "student" },
    },
    _sum: { amount: true },
    _max: { createdAt: true },
  });
  return rankLeaderboard(
    groups.map((g) => ({
      userId: g.userId,
      total: g._sum.amount ?? 0,
      reachedAt: g._max.createdAt ?? new Date(0),
    })),
  );
}

export type LeaderboardEntry = {
  position: number;
  userId: string;
  displayName: string;
  username: string;
  academyName: string;
  total: number;
  isMe: boolean;
};

export async function getLeaderboard(params: {
  viewer: { id: string; academyId: string };
  scope: LeaderboardScope;
  period: RankingPeriod;
  timeZone: string;
  now?: Date;
  limit?: number;
}): Promise<{ entries: LeaderboardEntry[]; me: LeaderboardEntry | null; range: DateRange }> {
  const now = params.now ?? new Date();
  const limit = params.limit ?? 50;
  const range = periodRange(params.period, now, params.timeZone);
  const rows = await getLeaderboardRows({
    range,
    academyId: params.scope === "academy" ? params.viewer.academyId : null,
  });

  const top = rows.slice(0, limit);
  const mine = rows.find((r) => r.userId === params.viewer.id) ?? null;
  const ids = [...new Set([...top.map((r) => r.userId), ...(mine ? [mine.userId] : [])])];
  const users = await prisma.user.findMany({
    where: { id: { in: ids } },
    select: { id: true, displayName: true, username: true, academy: { select: { name: true } } },
  });
  const byId = new Map(users.map((u) => [u.id, u]));

  const toEntry = (row: RankedRow): LeaderboardEntry => {
    const user = byId.get(row.userId);
    return {
      position: row.position,
      userId: row.userId,
      displayName: user?.displayName ?? "Unknown",
      username: user?.username ?? "",
      academyName: user?.academy.name ?? "",
      total: row.total,
      isMe: row.userId === params.viewer.id,
    };
  };

  return { entries: top.map(toEntry), me: mine ? toEntry(mine) : null, range };
}
