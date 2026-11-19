import { createAnthropic } from "@ai-sdk/anthropic";
import type { LanguageModel } from "ai";
import { createMockModel } from "./mock-model";

// All AI access goes through the Vercel AI SDK (RNF-05). Switching provider is a
// configuration change:
//   AI_PROVIDER="anthropic"  → @ai-sdk/anthropic with ANTHROPIC_API_KEY
//   AI_PROVIDER="gateway"    → Vercel AI Gateway, model ids like "google/gemini-2.5-flash"
//   AI_PROVIDER="mock"       → offline mock, no cost (local development and tests)

export type ModelRole = "customer" | "evaluator" | "translator";

const DEFAULT_MODEL_IDS: Record<ModelRole, string> = {
  customer: "claude-haiku-5-5",
  evaluator: "claude-sonnet-5-5",
  translator: "claude-haiku-5-5",
};

const ENV_KEYS: Record<ModelRole, string> = {
  customer: "AI_CUSTOMER_MODEL",
  evaluator: "AI_EVALUATOR_MODEL",
  translator: "AI_TRANSLATOR_MODEL",
};

export type ResolvedModel = { model: LanguageModel; modelId: string };

const overrides = new Map<ModelRole, ResolvedModel>();

/** Test hook: replace a model (for example with MockLanguageModelV4). */
export function setModelOverride(role: ModelRole, resolved: ResolvedModel | null): void {
  if (resolved) overrides.set(role, resolved);
  else overrides.delete(role);
}

export function clearModelOverrides(): void {
  overrides.clear();
}

let anthropicProvider: ReturnType<typeof createAnthropic> | null = null;

export function getModel(role: ModelRole): ResolvedModel {
  const override = overrides.get(role);
  if (override) return override;

  const provider = (process.env.AI_PROVIDER ?? "anthropic").toLowerCase();
  const configuredId = process.env[ENV_KEYS[role]]?.trim();

  if (provider === "mock") {
    const modelId = `mock-${configuredId || DEFAULT_MODEL_IDS[role]}`;
    return { model: createMockModel(role, modelId), modelId };
  }

  if (provider === "gateway") {
    const modelId = configuredId || `anthropic/${DEFAULT_MODEL_IDS[role]}`;
    return { model: modelId, modelId };
  }

  if (provider === "anthropic") {
    if (!process.env.ANTHROPIC_API_KEY) {
      throw new Error('ANTHROPIC_API_KEY is not set. Add it to .env or use AI_PROVIDER="mock".');
    }
    anthropicProvider ??= createAnthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    const modelId = configuredId || DEFAULT_MODEL_IDS[role];
    return { model: anthropicProvider(modelId), modelId };
  }

  throw new Error(`Unknown AI_PROVIDER "${provider}"`);
}
