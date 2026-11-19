import { randomUUID } from "node:crypto";
import { convertArrayToReadableStream, MockLanguageModelV4 } from "ai/test";
import { prisma } from "@/lib/db";
import { setModelOverride, type ModelRole } from "@/lib/ai/models";
import { hashPassword, syntheticEmail } from "@/lib/passwords";
import type { Role } from "@/generated/prisma/enums";

export function uid(prefix = "t"): string {
  return `${prefix}${randomUUID().replace(/-/g, "").slice(0, 10)}`;
}

export async function createAcademy(data: { timezone?: string; dailyCallLimit?: number; name?: string } = {}) {
  const slug = uid("acad-");
  return prisma.academy.create({
    data: {
      name: data.name ?? `Academy ${slug}`,
      slug,
      timezone: data.timezone ?? "America/Bogota",
      dailyCallLimit: data.dailyCallLimit ?? 10,
    },
  });
}

export async function createUser(params: {
  academyId: string;
  role?: Role;
  xpTotal?: number;
  password?: string;
  username?: string;
  displayName?: string;
}) {
  const username = (params.username ?? uid("user")).toLowerCase();
  const user = await prisma.user.create({
    data: {
      username,
      displayName: params.displayName ?? `User ${username}`,
      email: syntheticEmail(username),
      role: params.role ?? "student",
      academyId: params.academyId,
      xpTotal: params.xpTotal ?? 0,
    },
  });
  if (params.password) {
    await prisma.account.create({
      data: {
        userId: user.id,
        accountId: user.id,
        providerId: "credential",
        password: await hashPassword(params.password),
      },
    });
  }
  return user;
}

export function actorOf(user: { id: string; role: Role; academyId: string }) {
  return { id: user.id, role: user.role, academyId: user.academyId };
}

type GenerateResult = Awaited<ReturnType<MockLanguageModelV4["doGenerate"]>>;

export function textResult(text: string, usage = { input: 1000, output: 200 }): GenerateResult {
  return {
    content: [{ type: "text", text }],
    finishReason: { unified: "stop", raw: "stop" },
    usage: {
      inputTokens: { total: usage.input, noCache: usage.input, cacheRead: 0, cacheWrite: 0 },
      outputTokens: { total: usage.output, text: usage.output, reasoning: 0 },
    },
    warnings: [],
  };
}

/** Replaces a model with a mock that answers with the given texts in order (the last one repeats). */
export function mockModel(role: ModelRole, responses: string[], modelId = `mock-${role}`) {
  let i = 0;
  const model = new MockLanguageModelV4({
    modelId,
    doGenerate: async () => textResult(responses[Math.min(i++, responses.length - 1)]),
  });
  setModelOverride(role, { model, modelId });
  return model;
}

export const VALID_EVALUATION = {
  scores: { grammar: 72, vocabulary: 80, empathy: 65, protocol: 50, resolution: 90 },
  corrections: [
    {
      original: "I will check you account",
      corrected: "I will check your account",
      category: "grammar",
      explanation: "Use the possessive 'your' before a noun.",
    },
  ],
  betterPhrases: [
    { original: "Sorry", suggestion: "I apologize for the inconvenience", why: "More professional and empathetic." },
  ],
  protocolChecklist: { greeting: true, identityVerification: false, summary: true, closing: false },
  strengths: ["Friendly greeting."],
  improvements: ["Verify the customer's identity."],
  summary: "Good start. Remember to verify the identity.",
};

/** Expected weighted score for VALID_EVALUATION: 72*.25 + 80*.2 + 65*.2 + 50*.2 + 90*.15 = 70.5 → 71 */
export const VALID_EVALUATION_OVERALL = 71;

/** Creates a call that already ended with a few agent/customer messages. */
export async function createEndedCall(params: {
  userId: string;
  academyId: string;
  scenarioId?: string;
  agentTurns?: number;
  startedAt?: Date;
  agentLines?: string[];
}) {
  const turns = params.agentTurns ?? 5;
  const startedAt = params.startedAt ?? new Date();
  const lines = params.agentLines ?? [];
  const call = await prisma.call.create({
    data: {
      userId: params.userId,
      academyId: params.academyId,
      scenarioId: params.scenarioId ?? "telecom-address-change",
      status: "eval_pending",
      startedAt,
      endedAt: startedAt,
      lastActivityAt: startedAt,
      agentTurns: turns,
    },
  });
  let seq = 1;
  for (let t = 0; t < turns; t++) {
    await prisma.callMessage.create({
      data: { callId: call.id, seq: seq++, role: "agent", content: lines[t] ?? `Agent line ${t + 1}` },
    });
    await prisma.callMessage.create({
      data: { callId: call.id, seq: seq++, role: "customer", content: `Customer line ${t + 1}` },
    });
  }
  return call;
}

/** Streaming customer model without delays. Returns the mock so tests can inspect the prompts. */
export function mockCustomer(reply: string | (() => string) = "Hi, I need some help with my account.") {
  const model = new MockLanguageModelV4({
    modelId: "mock-claude-haiku-5-5",
    doStream: async () => {
      const text = typeof reply === "function" ? reply() : reply;
      return {
        stream: convertArrayToReadableStream([
          { type: "stream-start" as const, warnings: [] },
          { type: "text-start" as const, id: "t" },
          ...text.split(" ").map((w, i) => ({ type: "text-delta" as const, id: "t", delta: i === 0 ? w : ` ${w}` })),
          { type: "text-end" as const, id: "t" },
          {
            type: "finish" as const,
            finishReason: { unified: "stop" as const, raw: "stop" },
            usage: {
              inputTokens: { total: 500, noCache: 500, cacheRead: 0, cacheWrite: 0 },
              outputTokens: { total: 30, text: 30, reasoning: 0 },
            },
          },
        ]),
      };
    },
  });
  setModelOverride("customer", { model, modelId: "mock-claude-haiku-5-5" });
  return model;
}

export async function readAll(stream: AsyncIterable<string>): Promise<string> {
  let text = "";
  for await (const chunk of stream) text += chunk;
  return text;
}
