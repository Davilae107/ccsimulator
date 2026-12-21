import { prisma, isUniqueViolation, lockCall } from "@/lib/db";
import { AppError, NotFoundError, PermissionError } from "@/lib/errors";
import { EvaluationAttemptError, runEvaluation, type EvaluationResult } from "@/lib/ai/evaluator";
import { addUsage, computeCostUsd, type TokenUsage } from "@/lib/ai/pricing";
import { runTranslation, translationSchema, type TranslationEs } from "@/lib/ai/translator";
import { parseScenario } from "@/lib/scenarios/types";
import { grantRewardsForEvaluation } from "./rewards";

export const EVALUATION_ATTEMPTS = 2; // first try + one retry (RF-18)

export type EvaluateCallResult = { ok: true; evaluationId: string } | { ok: false; reason: "evaluation_failed" };

/**
 * Evaluates a call that ended ("eval_pending"). Tries twice; if both attempts fail
 * the call stays "eval_pending" and the player can retry from the results page.
 */
export async function evaluateCall(params: { callId: string; now?: Date }): Promise<EvaluateCallResult> {
  const now = params.now ?? new Date();
  const call = await prisma.call.findUnique({
    where: { id: params.callId },
    include: {
      scenario: true,
      user: { select: { displayName: true } },
      messages: { orderBy: { seq: "asc" } },
      evaluation: { select: { id: true } },
    },
  });
  if (!call) throw new NotFoundError("Call not found.");
  if (call.evaluation) return { ok: true, evaluationId: call.evaluation.id };
  if (call.status !== "eval_pending") throw new AppError("not_ready", "This call can't be evaluated.");

  const scenario = parseScenario(call.scenario);
  const messages = call.messages.map((m) => ({
    seq: m.seq,
    role: m.role,
    content: m.content,
    inputMode: m.inputMode,
  }));

  let spent: TokenUsage = { inputTokens: 0, outputTokens: 0 };
  let spentCost = 0;
  let result: EvaluationResult | null = null;

  for (let attempt = 1; attempt <= EVALUATION_ATTEMPTS && !result; attempt++) {
    try {
      result = await runEvaluation({ scenario, messages, agentName: call.user.displayName });
      spent = addUsage(spent, result.usage);
      spentCost += computeCostUsd(result.modelId, result.usage);
    } catch (error) {
      if (error instanceof EvaluationAttemptError) {
        spent = addUsage(spent, error.usage);
        spentCost += computeCostUsd(error.modelId, error.usage);
      }
      console.error(`Evaluation attempt ${attempt} failed for call ${call.id}`, error);
    }
  }

  const usageUpdate = {
    tokensIn: { increment: spent.inputTokens },
    tokensOut: { increment: spent.outputTokens },
    costUsd: { increment: spentCost },
  };

  if (!result) {
    await prisma.call.update({ where: { id: call.id }, data: usageUpdate });
    return { ok: false, reason: "evaluation_failed" };
  }

  const evaluated = result;
  try {
    const evaluationId = await prisma.$transaction(
      async (tx) => {
        await lockCall(tx, call.id);
        const existing = await tx.evaluation.findUnique({ where: { callId: call.id }, select: { id: true } });
        if (existing) return existing.id;

        const { output } = evaluated;
        const evaluation = await tx.evaluation.create({
          data: {
            callId: call.id,
            scores: evaluated.scores,
            overallScore: evaluated.overallScore,
            corrections: output.corrections,
            betterPhrases: output.betterPhrases,
            protocolChecklist: output.protocolChecklist,
            strengths: output.strengths,
            improvements: output.improvements,
            summaryEn: output.summary,
            model: evaluated.modelId,
            createdAt: now,
          },
        });
        await tx.call.update({ where: { id: call.id }, data: { status: "completed", ...usageUpdate } });
        await grantRewardsForEvaluation(tx, { evaluationId: evaluation.id, now });
        return evaluation.id;
      },
      { timeout: 20_000, maxWait: 10_000 },
    );
    return { ok: true, evaluationId };
  } catch (error) {
    if (isUniqueViolation(error)) {
      const existing = await prisma.evaluation.findUnique({ where: { callId: call.id }, select: { id: true } });
      if (existing) return { ok: true, evaluationId: existing.id };
    }
    throw error;
  }
}

/** Retry button for "eval_pending" calls. Only the owner can retry. */
export async function retryEvaluation(params: { callId: string; userId: string; now?: Date }) {
  const call = await prisma.call.findUnique({ where: { id: params.callId }, select: { userId: true } });
  if (!call) throw new NotFoundError("Call not found.");
  if (call.userId !== params.userId) throw new PermissionError();
  return evaluateCall({ callId: params.callId, now: params.now });
}

type Correction = { original: string; corrected: string; category: string; explanation: string };
type BetterPhrase = { original: string; suggestion: string; why: string };

function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

/**
 * Translates the feedback to Spanish with Haiku and stores it (RF-17, task 7).
 * A stored translation is returned without calling the model again.
 */
export async function translateEvaluation(params: { callId: string; userId: string }): Promise<TranslationEs> {
  const evaluation = await prisma.evaluation.findUnique({
    where: { callId: params.callId },
    include: { call: { select: { userId: true } } },
  });
  if (!evaluation) throw new NotFoundError("Evaluation not found.");
  if (evaluation.call.userId !== params.userId) throw new PermissionError();

  const cached = translationSchema.safeParse(evaluation.translationEs);
  if (cached.success) return cached.data;

  const { translation, usage, modelId } = await runTranslation({
    summary: evaluation.summaryEn,
    corrections: asArray<Correction>(evaluation.corrections).map((c) => c.explanation),
    betterPhrases: asArray<BetterPhrase>(evaluation.betterPhrases).map((p) => p.why),
    strengths: asArray<string>(evaluation.strengths),
    improvements: asArray<string>(evaluation.improvements),
  });

  await prisma.$transaction([
    prisma.evaluation.update({ where: { id: evaluation.id }, data: { translationEs: translation } }),
    prisma.call.update({
      where: { id: params.callId },
      data: {
        tokensIn: { increment: usage.inputTokens },
        tokensOut: { increment: usage.outputTokens },
        costUsd: { increment: computeCostUsd(modelId, usage) },
      },
    }),
  ]);
  return translation;
}
