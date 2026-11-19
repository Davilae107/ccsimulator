import { DAILY_FIRST_CALL_BONUS_XP, DIFFICULTY_LEVELS, MIN_AGENT_MESSAGES_FOR_XP, type Difficulty } from "./constants";
import { clampScore } from "./scoring";

export function difficultyMultiplier(difficulty: number): number {
  const level = DIFFICULTY_LEVELS[difficulty as Difficulty];
  if (!level) throw new Error(`Unknown difficulty ${difficulty}`);
  return level.xpMultiplier;
}

/** XP per call: 100 × difficulty multiplier × (score / 100), 0 for calls with fewer than 4 agent messages. */
export function computeCallXp(params: { score: number; difficulty: number; agentTurns: number }): number {
  if (params.agentTurns < MIN_AGENT_MESSAGES_FOR_XP) return 0;
  const score = clampScore(params.score);
  // 100 × m × (score / 100) simplifies to m × score, which stays exact for integer scores.
  return Math.round(difficultyMultiplier(params.difficulty) * score);
}

/** CC Coins per call: score ÷ 10, rounded down. */
export function computeCallCoins(score: number): number {
  return Math.floor(clampScore(score) / 10);
}

export type CallRewards = {
  callXp: number;
  dailyBonusXp: number;
  totalXp: number;
  coins: number;
};

/**
 * Rewards for one evaluated call. The first call of the day adds 25 XP, but only
 * when the call itself earns XP, so empty calls stay at 0 XP.
 */
export function computeCallRewards(params: {
  score: number;
  difficulty: number;
  agentTurns: number;
  isFirstRewardedCallOfDay: boolean;
}): CallRewards {
  const callXp = computeCallXp(params);
  const qualifies = params.agentTurns >= MIN_AGENT_MESSAGES_FOR_XP;
  const dailyBonusXp = qualifies && params.isFirstRewardedCallOfDay ? DAILY_FIRST_CALL_BONUS_XP : 0;
  return {
    callXp,
    dailyBonusXp,
    totalXp: callXp + dailyBonusXp,
    coins: computeCallCoins(params.score),
  };
}
