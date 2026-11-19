import { describe, expect, it } from "vitest";
import {
  ACTS,
  ACT_LENGTH,
  DURATION,
  actIndexAt,
  actProgress,
  easeOutBack,
  fadeWindow,
} from "@/components/how-it-works/timeline";

describe("how it works timeline", () => {
  it("has 3 steps of equal length", () => {
    expect(ACTS.map((a) => a.id)).toEqual(["call", "evaluation", "rewards"]);
    expect(DURATION).toBe(3 * ACT_LENGTH);
  });

  it("finds the step for any time, looping after the end", () => {
    expect(actIndexAt(0)).toBe(0);
    expect(actIndexAt(ACT_LENGTH - 0.01)).toBe(0);
    expect(actIndexAt(ACT_LENGTH)).toBe(1);
    expect(actIndexAt(DURATION - 0.01)).toBe(2);
    expect(actIndexAt(DURATION + 1)).toBe(0);
    expect(actIndexAt(-1)).toBe(2);
  });

  it("reports progress inside the step", () => {
    expect(actProgress(ACT_LENGTH * 1.5)).toBeCloseTo(0.5);
    expect(actProgress(0)).toBe(0);
  });

  it("fades in and out inside a window", () => {
    expect(fadeWindow(0, 0, 9, 0.5, 0.5)).toBe(0);
    expect(fadeWindow(0.25, 0, 9, 0.5, 0.5)).toBeCloseTo(0.5);
    expect(fadeWindow(4, 0, 9, 0.5, 0.5)).toBe(1);
    expect(fadeWindow(9, 0, 9, 0.5, 0.5)).toBe(0);
  });

  it("eases with a small overshoot that ends at 1", () => {
    expect(easeOutBack(0)).toBe(0);
    expect(easeOutBack(1)).toBeCloseTo(1);
    expect(Math.max(...[0.6, 0.7, 0.8].map(easeOutBack))).toBeGreaterThan(1);
  });
});
