// USD per million tokens (input / output), from docs/requisitos.md Annex A.
const PRICES: Record<string, { input: number; output: number }> = {
  "claude-haiku-5-5": { input: 0.1, output: 0.5 },
  "claude-sonnet-5-5": { input: 2, output: 10 },
  "gemini-2.5-flash-lite": { input: 0.1, output: 0.4 },
  "gemini-2.5-flash": { input: 0.3, output: 2.5 },
};

/** Strips gateway ("anthropic/...") and mock ("mock-...") prefixes before the lookup. */
function normalizeModelId(modelId: string): string {
  const withoutProvider = modelId.includes("/") ? modelId.split("/").pop()! : modelId;
  return withoutProvider.replace(/^mock-/, "");
}

export function getModelPrice(modelId: string): { input: number; output: number } {
  return PRICES[normalizeModelId(modelId)] ?? { input: 0, output: 0 };
}

export type TokenUsage = { inputTokens: number; outputTokens: number };

export function computeCostUsd(modelId: string, usage: TokenUsage): number {
  const price = getModelPrice(modelId);
  const cost = (usage.inputTokens / 1_000_000) * price.input + (usage.outputTokens / 1_000_000) * price.output;
  return Math.round(cost * 1_000_000) / 1_000_000;
}

export function toTokenUsage(usage: { inputTokens?: number; outputTokens?: number } | undefined | null): TokenUsage {
  return {
    inputTokens: usage?.inputTokens ?? 0,
    outputTokens: usage?.outputTokens ?? 0,
  };
}

export function addUsage(a: TokenUsage, b: TokenUsage): TokenUsage {
  return { inputTokens: a.inputTokens + b.inputTokens, outputTokens: a.outputTokens + b.outputTokens };
}
