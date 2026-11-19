import { describe, expect, it } from "vitest";
import { clampScore, clampScores, computeOverallScore } from "@/lib/game/scoring";

describe("computeOverallScore (RF-15)", () => {
  it("applies the fixed weights 25/20/20/20/15", () => {
    // 72*.25 + 80*.2 + 65*.2 + 50*.2 + 90*.15 = 70.5
    expect(computeOverallScore({ grammar: 72, vocabulary: 80, empathy: 65, protocol: 50, resolution: 90 })).toBe(71);
  });

  it("gives 100 for perfect scores and 0 for empty scores", () => {
    expect(computeOverallScore({ grammar: 100, vocabulary: 100, empathy: 100, protocol: 100, resolution: 100 })).toBe(
      100,
    );
    expect(computeOverallScore({})).toBe(0);
  });

  it("weights grammar more than resolution", () => {
    const grammarOnly = computeOverallScore({ grammar: 100, vocabulary: 0, empathy: 0, protocol: 0, resolution: 0 });
    const resolutionOnly = computeOverallScore({ grammar: 0, vocabulary: 0, empathy: 0, protocol: 0, resolution: 100 });
    expect(grammarOnly).toBe(25);
    expect(resolutionOnly).toBe(15);
  });

  it("clamps out-of-range values before weighting (RNF-02)", () => {
    expect(computeOverallScore({ grammar: 500, vocabulary: 500, empathy: 500, protocol: 500, resolution: 500 })).toBe(
      100,
    );
    expect(computeOverallScore({ grammar: -50, vocabulary: 0, empathy: 0, protocol: 0, resolution: 0 })).toBe(0);
  });
});

describe("clampScore", () => {
  it("limits values to 0..100 and rounds", () => {
    expect(clampScore(150)).toBe(100);
    expect(clampScore(-3)).toBe(0);
    expect(clampScore(72.6)).toBe(73);
  });

  it("turns non-numeric values into 0", () => {
    expect(clampScore("abc")).toBe(0);
    expect(clampScore(Number.NaN)).toBe(0);
    expect(clampScore(undefined)).toBe(0);
  });

  it("clamps every category", () => {
    expect(clampScores({ grammar: 101, vocabulary: 50 })).toEqual({
      grammar: 100,
      vocabulary: 50,
      empathy: 0,
      protocol: 0,
      resolution: 0,
    });
  });
});
