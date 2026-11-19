import { SCORE_CATEGORIES, type ScoreCategory } from "./constants";
import { clampScores } from "./scoring";
import { monthKey } from "./dates";

export type ScoreAverages = {
  count: number;
  overall: number | null;
  categories: Record<ScoreCategory, number | null>;
};

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/** Average per category for a student's evaluated calls (RF-27). */
export function averageScores(evaluations: { scores: unknown; overallScore: number }[]): ScoreAverages {
  const count = evaluations.length;
  const categories = Object.fromEntries(SCORE_CATEGORIES.map((c) => [c, null])) as Record<ScoreCategory, number | null>;
  if (count === 0) return { count, overall: null, categories };

  for (const category of SCORE_CATEGORIES) {
    const sum = evaluations.reduce(
      (acc, e) => acc + clampScores((e.scores ?? {}) as Partial<Record<ScoreCategory, unknown>>)[category],
      0,
    );
    categories[category] = round1(sum / count);
  }
  const overall = round1(evaluations.reduce((acc, e) => acc + e.overallScore, 0) / count);
  return { count, overall, categories };
}

export type CostRow = {
  academyId: string;
  academyName: string;
  startedAt: Date;
  tokensIn: number;
  tokensOut: number;
  costUsd: number;
};

export type CostSummary = {
  month: string;
  academyId: string;
  academyName: string;
  calls: number;
  tokensIn: number;
  tokensOut: number;
  costUsd: number;
};

/** Tokens and cost per academy and month (RF-28). Months are in UTC. */
export function aggregateCosts(rows: CostRow[]): CostSummary[] {
  const map = new Map<string, CostSummary>();
  for (const row of rows) {
    const month = monthKey(row.startedAt, "UTC");
    const key = `${month}|${row.academyId}`;
    const entry =
      map.get(key) ??
      ({
        month,
        academyId: row.academyId,
        academyName: row.academyName,
        calls: 0,
        tokensIn: 0,
        tokensOut: 0,
        costUsd: 0,
      } satisfies CostSummary);
    entry.calls += 1;
    entry.tokensIn += row.tokensIn;
    entry.tokensOut += row.tokensOut;
    entry.costUsd += row.costUsd;
    map.set(key, entry);
  }
  return [...map.values()]
    .map((e) => ({ ...e, costUsd: Math.round(e.costUsd * 1_000_000) / 1_000_000 }))
    .sort((a, b) => b.month.localeCompare(a.month) || a.academyName.localeCompare(b.academyName));
}
