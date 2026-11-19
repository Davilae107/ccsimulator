import { RANKS, type Difficulty, type RankName } from "./constants";

export type RankInfo = {
  name: RankName;
  index: number;
  minXp: number;
  nextRank: { name: RankName; minXp: number } | null;
  /** 0..1 progress towards the next rank (1 at max rank). */
  progress: number;
};

export function getRank(xpTotal: number): RankInfo {
  const xp = Math.max(0, Math.floor(xpTotal));
  let index = 0;
  for (let i = 0; i < RANKS.length; i++) {
    if (xp >= RANKS[i].minXp) index = i;
  }
  const current = RANKS[index];
  const next = RANKS[index + 1] ?? null;
  const progress = next ? (xp - current.minXp) / (next.minXp - current.minXp) : 1;
  return {
    name: current.name,
    index,
    minXp: current.minXp,
    nextRank: next ? { name: next.name, minXp: next.minXp } : null,
    progress: Math.min(1, Math.max(0, progress)),
  };
}

/**
 * Highest difficulty level the player can play. Trainee unlocks level 1,
 * Junior Agent level 2, Agent level 3, Senior Agent level 4 and Team Lead (and above) level 5.
 */
export function maxUnlockedDifficulty(xpTotal: number): Difficulty {
  const { index } = getRank(xpTotal);
  return Math.min(5, index + 1) as Difficulty;
}

export function isDifficultyUnlocked(xpTotal: number, difficulty: number): boolean {
  return difficulty >= 1 && difficulty <= maxUnlockedDifficulty(xpTotal);
}

export function didRankUp(xpBefore: number, xpAfter: number): { from: RankName; to: RankName } | null {
  const before = getRank(xpBefore);
  const after = getRank(xpAfter);
  return after.index > before.index ? { from: before.name, to: after.name } : null;
}
