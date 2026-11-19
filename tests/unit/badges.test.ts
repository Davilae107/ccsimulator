import { describe, expect, it } from "vitest";
import { BADGE_DEFINITIONS, badgesToAward, type BadgeContext } from "@/lib/game/badges";

const base: BadgeContext = {
  evaluatedCalls: 0,
  currentStreak: 0,
  distinctIndustries: 0,
  angryHighScoreCalls: 0,
  lastCall: null,
  previousWeekAcademyPosition: null,
};

function codes(ctx: Partial<BadgeContext>, earned: string[] = []) {
  return badgesToAward({ ...base, ...ctx }, earned).map((b) => b.code);
}

describe("badge rules (RF-23)", () => {
  it("defines the 8 starting badges", () => {
    expect(BADGE_DEFINITIONS.map((b) => b.code)).toEqual([
      "first_call",
      "perfect_grammar",
      "angry_customer_tamer",
      "on_fire",
      "unstoppable",
      "explorer",
      "top_3",
      "century",
    ]);
  });

  it("First Call: first evaluated call", () => {
    expect(codes({ evaluatedCalls: 0 })).not.toContain("first_call");
    expect(codes({ evaluatedCalls: 1 })).toContain("first_call");
  });

  it("Perfect Grammar: 0 grammar mistakes with at least 8 agent messages", () => {
    expect(codes({ lastCall: { agentTurns: 8, grammarCorrections: 0 } })).toContain("perfect_grammar");
    expect(codes({ lastCall: { agentTurns: 7, grammarCorrections: 0 } })).not.toContain("perfect_grammar");
    expect(codes({ lastCall: { agentTurns: 12, grammarCorrections: 1 } })).not.toContain("perfect_grammar");
  });

  it("Angry Customer Tamer: 5 angry-customer calls scoring 80+", () => {
    expect(codes({ angryHighScoreCalls: 4 })).not.toContain("angry_customer_tamer");
    expect(codes({ angryHighScoreCalls: 5 })).toContain("angry_customer_tamer");
  });

  it("On Fire: 7-day streak", () => {
    expect(codes({ currentStreak: 6 })).not.toContain("on_fire");
    expect(codes({ currentStreak: 7 })).toContain("on_fire");
  });

  it("Unstoppable: 30-day streak", () => {
    expect(codes({ currentStreak: 29 })).not.toContain("unstoppable");
    expect(codes({ currentStreak: 30 })).toEqual(expect.arrayContaining(["on_fire", "unstoppable"]));
  });

  it("Explorer: 5 different industries", () => {
    expect(codes({ distinctIndustries: 4 })).not.toContain("explorer");
    expect(codes({ distinctIndustries: 5 })).toContain("explorer");
  });

  it("Top 3: top 3 of the academy in the previous week", () => {
    expect(codes({ previousWeekAcademyPosition: 3 })).toContain("top_3");
    expect(codes({ previousWeekAcademyPosition: 4 })).not.toContain("top_3");
    expect(codes({ previousWeekAcademyPosition: null })).not.toContain("top_3");
  });

  it("Century: 100 evaluated calls", () => {
    expect(codes({ evaluatedCalls: 99 })).not.toContain("century");
    expect(codes({ evaluatedCalls: 100 })).toContain("century");
  });

  it("never awards a badge twice", () => {
    expect(codes({ evaluatedCalls: 100 }, ["first_call", "century"])).toEqual([]);
  });

  it("every badge gives coins", () => {
    for (const badge of BADGE_DEFINITIONS) expect(badge.coinReward).toBeGreaterThan(0);
  });
});
