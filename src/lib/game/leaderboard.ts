export type LeaderboardRow = {
  userId: string;
  total: number;
  /** When the player reached this total (their last XP event in the period). */
  reachedAt: Date;
};

export type RankedRow = LeaderboardRow & { position: number };

/**
 * Orders by XP, highest first. Ties go to the player who reached the total first (RF-24, task 9).
 */
export function rankLeaderboard(rows: LeaderboardRow[]): RankedRow[] {
  return [...rows]
    .filter((row) => row.total > 0)
    .sort(
      (a, b) => b.total - a.total || a.reachedAt.getTime() - b.reachedAt.getTime() || a.userId.localeCompare(b.userId),
    )
    .map((row, i) => ({ ...row, position: i + 1 }));
}
