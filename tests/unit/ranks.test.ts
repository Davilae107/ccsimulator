import { describe, expect, it } from "vitest";
import { didRankUp, getRank, isDifficultyUnlocked, maxUnlockedDifficulty } from "@/lib/game/ranks";

describe("rank thresholds (RF-20)", () => {
  it.each([
    [0, "Trainee"],
    [499, "Trainee"],
    [500, "Junior Agent"],
    [1499, "Junior Agent"],
    [1500, "Agent"],
    [4000, "Senior Agent"],
    [8000, "Team Lead"],
    [15000, "Supervisor"],
    [29999, "Supervisor"],
    [30000, "Operations Manager"],
    [1_000_000, "Operations Manager"],
  ])("%i XP is %s", (xp, name) => {
    expect(getRank(xp).name).toBe(name);
  });

  it("reports progress towards the next rank", () => {
    const rank = getRank(1000);
    expect(rank.nextRank).toEqual({ name: "Agent", minXp: 1500 });
    expect(rank.progress).toBeCloseTo(0.5);
    expect(getRank(30000).nextRank).toBeNull();
    expect(getRank(30000).progress).toBe(1);
  });
});

describe("difficulty unlocks", () => {
  it.each([
    [0, 1],
    [500, 2],
    [1500, 3],
    [4000, 4],
    [8000, 5],
    [30000, 5],
  ])("%i XP unlocks up to level %i", (xp, level) => {
    expect(maxUnlockedDifficulty(xp)).toBe(level);
  });

  it("keeps higher levels locked", () => {
    expect(isDifficultyUnlocked(499, 2)).toBe(false);
    expect(isDifficultyUnlocked(500, 2)).toBe(true);
    expect(isDifficultyUnlocked(500, 3)).toBe(false);
    expect(isDifficultyUnlocked(0, 0)).toBe(false);
  });
});

describe("rank up detection", () => {
  it("detects crossing a threshold", () => {
    expect(didRankUp(450, 520)).toEqual({ from: "Trainee", to: "Junior Agent" });
    expect(didRankUp(100, 200)).toBeNull();
  });
});
