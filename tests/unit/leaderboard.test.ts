import { describe, expect, it } from "vitest";
import { rankLeaderboard } from "@/lib/game/leaderboard";

describe("leaderboard ordering", () => {
  it("orders by XP, highest first", () => {
    const ranked = rankLeaderboard([
      { userId: "a", total: 100, reachedAt: new Date("2026-11-17T10:00:00Z") },
      { userId: "b", total: 300, reachedAt: new Date("2026-11-17T10:00:00Z") },
      { userId: "c", total: 200, reachedAt: new Date("2026-11-17T10:00:00Z") },
    ]);
    expect(ranked.map((r) => [r.userId, r.position])).toEqual([
      ["b", 1],
      ["c", 2],
      ["a", 3],
    ]);
  });

  it("breaks ties in favor of whoever reached the total first", () => {
    const ranked = rankLeaderboard([
      { userId: "late", total: 150, reachedAt: new Date("2026-11-18T12:00:00Z") },
      { userId: "early", total: 150, reachedAt: new Date("2026-11-17T09:00:00Z") },
    ]);
    expect(ranked.map((r) => r.userId)).toEqual(["early", "late"]);
  });

  it("leaves out players with no XP", () => {
    expect(rankLeaderboard([{ userId: "z", total: 0, reachedAt: new Date() }])).toEqual([]);
  });
});
