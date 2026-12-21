import { streamText, type ModelMessage } from "ai";
import { prisma, lockCall, lockUser, type Tx } from "@/lib/db";
import { AppError, NotFoundError, PermissionError } from "@/lib/errors";
import { buildCustomerSystemPrompt } from "@/lib/ai/customer-prompt";
import { getModel } from "@/lib/ai/models";
import { computeCostUsd, toTokenUsage } from "@/lib/ai/pricing";
import { parseScenario } from "@/lib/scenarios/types";
import { ABANDON_AFTER_MINUTES, MAX_AGENT_MESSAGES_PER_CALL } from "@/lib/game/constants";
import { isDifficultyUnlocked } from "@/lib/game/ranks";
import { startOfLocalDay } from "@/lib/game/dates";
import type { InputMode } from "@/generated/prisma/enums";

// Call engine (task 5). It works with plain text turns: an agent turn goes in and
// a stream of customer text comes out (RNF-06). The voice layer (v1.2.0) runs in the
// browser (src/lib/voice): speech-to-text before the engine, text-to-speech after it.
// The engine only stores whether the agent typed or spoke each turn (inputMode).

export const CALL_ERRORS = {
  daily_limit: "You reached today's call limit. Come back tomorrow!",
  locked: "This scenario is locked. Earn more XP to unlock its level.",
  scenario_not_found: "This scenario is not available.",
  call_in_progress: "You already have a call in progress. Finish it first.",
  not_in_progress: "This call has already ended.",
  abandoned: "This call was closed after 30 minutes without activity.",
  message_limit: `You reached the limit of ${MAX_AGENT_MESSAGES_PER_CALL} messages. End the call to get your evaluation.`,
} as const;

export class CallError extends AppError {
  constructor(
    readonly reason: keyof typeof CALL_ERRORS,
    readonly callId?: string,
  ) {
    super(reason, CALL_ERRORS[reason], reason === "daily_limit" || reason === "message_limit" ? 429 : 409);
    this.name = "CallError";
  }
}

function staleBefore(now: Date): Date {
  return new Date(now.getTime() - ABANDON_AFTER_MINUTES * 60 * 1000);
}

/** Marks open calls without activity for 30 minutes as abandoned (RF-13). No cron needed. */
export async function markStaleCallsAbandoned(now: Date, userId?: string): Promise<number> {
  const result = await prisma.call.updateMany({
    where: { status: "in_progress", lastActivityAt: { lt: staleBefore(now) }, ...(userId ? { userId } : {}) },
    data: { status: "abandoned", endedAt: now },
  });
  return result.count;
}

export async function countCallsToday(userId: string, timeZone: string, now: Date): Promise<number> {
  return prisma.call.count({ where: { userId, startedAt: { gte: startOfLocalDay(now, timeZone) } } });
}

export async function getActiveCall(userId: string, now: Date) {
  await markStaleCallsAbandoned(now, userId);
  return prisma.call.findFirst({
    where: { userId, status: "in_progress" },
    include: { scenario: true },
    orderBy: { startedAt: "desc" },
  });
}

/**
 * Starts a call ("Call connected"). The user row is locked so the daily limit can't
 * be bypassed with parallel requests (RNF-03).
 */
export async function startCall(params: { userId: string; scenarioId: string; now?: Date }) {
  const now = params.now ?? new Date();
  await markStaleCallsAbandoned(now, params.userId);

  return prisma.$transaction(async (tx) => {
    await lockUser(tx, params.userId);
    const user = await tx.user.findUniqueOrThrow({ where: { id: params.userId }, include: { academy: true } });
    if (user.role !== "student") throw new PermissionError("Only students can take calls.");

    const scenario = await tx.scenario.findUnique({ where: { id: params.scenarioId } });
    if (!scenario || !scenario.active) throw new CallError("scenario_not_found");
    if (!isDifficultyUnlocked(user.xpTotal, scenario.difficulty)) throw new CallError("locked");

    const open = await tx.call.findFirst({
      where: { userId: user.id, status: "in_progress" },
      select: { id: true },
    });
    if (open) throw new CallError("call_in_progress", open.id);

    const today = await tx.call.count({
      where: { userId: user.id, startedAt: { gte: startOfLocalDay(now, user.academy.timezone) } },
    });
    if (today >= user.academy.dailyCallLimit) throw new CallError("daily_limit");

    return tx.call.create({
      data: {
        userId: user.id,
        academyId: user.academyId,
        scenarioId: scenario.id,
        startedAt: now,
        lastActivityAt: now,
      },
    });
  });
}

function toModelMessages(messages: { role: "agent" | "customer"; content: string }[]): ModelMessage[] {
  return messages.map((m) =>
    m.role === "agent" ? { role: "user", content: m.content } : { role: "assistant", content: m.content },
  );
}

async function nextSeq(callId: string, tx: Tx): Promise<number> {
  const last = await tx.callMessage.findFirst({ where: { callId }, orderBy: { seq: "desc" }, select: { seq: true } });
  return (last?.seq ?? 0) + 1;
}

/** Saves the agent's turn and enforces the 20 message limit and the inactivity rule. */
async function recordAgentTurn(params: {
  callId: string;
  userId: string;
  content: string;
  inputMode: InputMode;
  now: Date;
}) {
  const { callId, userId, content, inputMode, now } = params;
  // Close the call first if it went stale, outside the turn's transaction so the
  // status change is not rolled back by the error below.
  await prisma.call.updateMany({
    where: { id: callId, userId, status: "in_progress", lastActivityAt: { lt: staleBefore(now) } },
    data: { status: "abandoned", endedAt: now },
  });

  return prisma.$transaction(async (tx) => {
    await lockCall(tx, callId);
    const call = await tx.call.findUnique({ where: { id: callId }, include: { scenario: true } });
    if (!call) throw new NotFoundError("Call not found.");
    if (call.userId !== userId) throw new PermissionError();
    if (call.status === "abandoned") throw new CallError("abandoned");
    if (call.status !== "in_progress") throw new CallError("not_in_progress");
    if (call.agentTurns >= MAX_AGENT_MESSAGES_PER_CALL) throw new CallError("message_limit");

    const seq = await nextSeq(callId, tx);
    const message = await tx.callMessage.create({
      data: { callId, seq, role: "agent", content, inputMode, createdAt: now },
    });
    await tx.call.update({
      where: { id: callId },
      data: { agentTurns: { increment: 1 }, lastActivityAt: now },
    });
    const history = await tx.callMessage.findMany({ where: { callId }, orderBy: { seq: "asc" } });
    return { call, message, history };
  });
}

async function saveCustomerTurn(params: {
  callId: string;
  text: string;
  modelId: string;
  usage: { inputTokens: number; outputTokens: number };
}) {
  const { callId, text, modelId, usage } = params;
  await prisma.$transaction(async (tx) => {
    await lockCall(tx, callId);
    const seq = await nextSeq(callId, tx);
    await tx.callMessage.create({ data: { callId, seq, role: "customer", content: text } });
    await tx.call.update({
      where: { id: callId },
      data: {
        lastActivityAt: new Date(),
        tokensIn: { increment: usage.inputTokens },
        tokensOut: { increment: usage.outputTokens },
        costUsd: { increment: computeCostUsd(modelId, usage) },
      },
    });
  });
}

/** Undo an agent turn when the customer could not answer, so the message can be sent again. */
async function rollbackAgentTurn(callId: string, messageId: string) {
  await prisma.$transaction(async (tx) => {
    await lockCall(tx, callId);
    const deleted = await tx.callMessage.deleteMany({ where: { id: messageId } });
    if (deleted.count > 0) {
      await tx.call.update({ where: { id: callId }, data: { agentTurns: { decrement: 1 } } });
    }
  });
}

export type AgentTurnResult = {
  agentMessage: { id: string; seq: number; content: string };
  /** Customer reply, chunk by chunk (RF-10). */
  textStream: AsyncIterable<string>;
  /** Resolves with the saved customer reply, or null if the model failed (the turn is rolled back). */
  completion: Promise<string | null>;
};

/**
 * Processes one agent turn: saves it, asks the customer model for a reply and
 * streams it back. The reply and token usage are saved when the stream ends,
 * even if the browser disconnects.
 */
export async function submitAgentTurn(params: {
  callId: string;
  userId: string;
  content: string;
  /** "voice" when the agent spoke and the browser transcribed it. Defaults to "text". */
  inputMode?: InputMode;
  now?: Date;
}): Promise<AgentTurnResult> {
  const now = params.now ?? new Date();
  const { call, message, history } = await recordAgentTurn({
    ...params,
    inputMode: params.inputMode ?? "text",
    now,
  });
  const scenario = parseScenario(call.scenario);
  const { model, modelId } = getModel("customer");

  const result = streamText({
    model,
    instructions: buildCustomerSystemPrompt(scenario),
    messages: toModelMessages(history),
    maxOutputTokens: 250,
    temperature: 0.8,
    maxRetries: 1,
    onError: ({ error }) => {
      console.error("Customer model error", error);
    },
  });

  const completion = (async () => {
    try {
      const text = (await result.text).trim();
      const usage = toTokenUsage(await result.totalUsage);
      if (!text) throw new Error("Empty customer reply");
      await saveCustomerTurn({ callId: call.id, text, modelId, usage });
      return text;
    } catch (error) {
      console.error("Customer turn failed", error);
      await rollbackAgentTurn(call.id, message.id);
      return null;
    }
  })();

  // Keep processing the model stream even if nobody reads it (for example, the client left).
  void result.consumeStream();

  return {
    agentMessage: { id: message.id, seq: message.seq, content: message.content },
    textStream: result.textStream,
    completion,
  };
}

/**
 * Ends a call from the agent's side (RF-12). Calls with at least one agent message
 * move to "eval_pending" until the evaluation is saved; empty calls are abandoned.
 */
export async function endCall(params: { callId: string; userId: string; now?: Date }) {
  const now = params.now ?? new Date();
  return prisma.$transaction(async (tx) => {
    await lockCall(tx, params.callId);
    const call = await tx.call.findUnique({ where: { id: params.callId } });
    if (!call) throw new NotFoundError("Call not found.");
    if (call.userId !== params.userId) throw new PermissionError();
    if (call.status !== "in_progress") return call;
    const status = call.agentTurns > 0 ? "eval_pending" : "abandoned";
    return tx.call.update({ where: { id: call.id }, data: { status, endedAt: now } });
  });
}
