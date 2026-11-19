import { describe, expect, it } from "vitest";
import { computeCallCoins, computeCallRewards, computeCallXp, difficultyMultiplier } from "@/lib/game/xp";

describe("XP formula (RF-19): 100 × multiplier × score/100", () => {
  it.each([
    [1, 1, 80, 80],
    [2, 1.5, 80, 120],
    [3, 2, 80, 160],
    [4, 3, 80, 240],
    [5, 4, 80, 320],
  ])("level %i uses multiplier %d", (difficulty, multiplier, score, expected) => {
    expect(difficultyMultiplier(difficulty)).toBe(multiplier);
    expect(computeCallXp({ score, difficulty, agentTurns: 10 })).toBe(expected);
  });

  it("rounds fractional XP", () => {
    expect(computeCallXp({ score: 71, difficulty: 2, agentTurns: 6 })).toBe(107); // 106.5
  });

  it("gives 0 XP for calls with fewer than 4 agent messages", () => {
    expect(computeCallXp({ score: 100, difficulty: 5, agentTurns: 3 })).toBe(0);
    expect(computeCallXp({ score: 100, difficulty: 5, agentTurns: 4 })).toBe(400);
  });

  it("rejects unknown difficulty levels", () => {
    expect(() => difficultyMultiplier(6)).toThrow();
  });
});

describe("CC Coins", () => {
  it("is the score divided by 10, rounded down", () => {
    expect(computeCallCoins(87)).toBe(8);
    expect(computeCallCoins(100)).toBe(10);
    expect(computeCallCoins(9)).toBe(0);
  });
});

describe("daily first-call bonus", () => {
  it("adds 25 XP to the first rewarded call of the day", () => {
    expect(computeCallRewards({ score: 50, difficulty: 1, agentTurns: 5, isFirstRewardedCallOfDay: true })).toEqual({
      callXp: 50,
      dailyBonusXp: 25,
      totalXp: 75,
      coins: 5,
    });
  });

  it("does not repeat the bonus later in the day", () => {
    expect(
      computeCallRewards({ score: 50, difficulty: 1, agentTurns: 5, isFirstRewardedCallOfDay: false }).totalXp,
    ).toBe(50);
  });

  it("does not give the bonus for calls under 4 messages", () => {
    const rewards = computeCallRewards({ score: 90, difficulty: 1, agentTurns: 2, isFirstRewardedCallOfDay: true });
    expect(rewards.totalXp).toBe(0);
    expect(rewards.coins).toBe(9);
  });
});
