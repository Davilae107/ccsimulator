import { SCORE_CATEGORIES, SCORE_WEIGHTS, type ScoreCategory } from "./constants";

export type CategoryScores = Record<ScoreCategory, number>;

/** Clamps a model-provided score to an integer between 0 and 100 (RNF-02). */
export function clampScore(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.round(Math.min(100, Math.max(0, n)));
}

export function clampScores(scores: Partial<Record<ScoreCategory, unknown>>): CategoryScores {
  const result = {} as CategoryScores;
  for (const category of SCORE_CATEGORIES) {
    result[category] = clampScore(scores[category]);
  }
  return result;
}

/**
 * Weighted total score computed on the server with fixed weights (RF-15).
 * The AI never decides this number.
 */
export function computeOverallScore(scores: Partial<Record<ScoreCategory, unknown>>): number {
  const clamped = clampScores(scores);
  let total = 0;
  for (const category of SCORE_CATEGORIES) {
    total += clamped[category] * SCORE_WEIGHTS[category];
  }
  // Trim floating point noise (70.49999999 → 70.5) before rounding half up.
  return clampScore(Number(total.toFixed(6)));
}
