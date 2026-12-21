import { afterAll, afterEach, describe, expect, it } from "vitest";
import { clearModelOverrides } from "@/lib/ai/models";
import { LEVEL_RULES, BEHAVIOR_RULES } from "@/lib/ai/customer-prompt";
import { CallError, endCall, markStaleCallsAbandoned, startCall, submitAgentTurn } from "@/lib/calls/engine";
import { prisma } from "@/lib/db";
import { MAX_AGENT_MESSAGES_PER_CALL } from "@/lib/game/constants";
import { createAcademy, createUser, mockCustomer, readAll } from "./helpers";

afterEach(() => clearModelOverrides());
afterAll(async () => {
  await prisma.$disconnect();
});

async function newStudent(options: { xpTotal?: number; dailyCallLimit?: number } = {}) {
  const academy = await createAcademy({ dailyCallLimit: options.dailyCallLimit ?? 10 });
  const user = await createUser({ academyId: academy.id, xpTotal: options.xpTotal ?? 0 });
  return { academy, user };
}

async function talk(callId: string, userId: string, content: string, now?: Date) {
  const turn = await submitAgentTurn({ callId, userId, content, now });
  const streamed = await readAll(turn.textStream).catch(() => "");
  const saved = await turn.completion;
  return { streamed, saved };
}

describe("customer prompt sent to the model (task 5)", () => {
  it("includes the level rules and the behavior rules", async () => {
    const model = mockCustomer();
    const { user } = await newStudent();
    const call = await startCall({ userId: user.id, scenarioId: "telecom-address-change" });
    await talk(call.id, user.id, "Thank you for calling SkyLink Mobile, my name is Ana.");

    const prompt = model.doStreamCalls[0].prompt;
    const system = prompt.find((m) => m.role === "system");
    expect(system?.content).toEqual(expect.stringContaining(LEVEL_RULES[1][0]));
    for (const rule of BEHAVIOR_RULES) expect(system?.content).toEqual(expect.stringContaining(rule));
    expect(prompt.filter((m) => m.role === "user")).toHaveLength(1);
  });
});

describe("call engine", () => {
  it("streams the reply and saves the messages in order", async () => {
    mockCustomer("Hello, I moved and need to change my address.");
    const { user } = await newStudent();
    const call = await startCall({ userId: user.id, scenarioId: "telecom-address-change" });

    const first = await talk(call.id, user.id, "Hello, thank you for calling.");
    expect(first.streamed).toBe("Hello, I moved and need to change my address.");
    expect(first.saved).toBe(first.streamed);
    await talk(call.id, user.id, "Can I have your account number?");
    await talk(call.id, user.id, "Thank you.");

    const messages = await prisma.callMessage.findMany({ where: { callId: call.id }, orderBy: { seq: "asc" } });
    expect(messages.map((m) => m.seq)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(messages.map((m) => m.role)).toEqual(["agent", "customer", "agent", "customer", "agent", "customer"]);
    expect(messages[2].content).toBe("Can I have your account number?");

    const saved = await prisma.call.findUniqueOrThrow({ where: { id: call.id } });
    expect(saved.agentTurns).toBe(3);
    expect(saved.tokensIn).toBe(1500);
    expect(saved.tokensOut).toBe(90);
    expect(Number(saved.costUsd)).toBeCloseTo((3 * (500 * 0.1 + 30 * 0.5)) / 1_000_000, 8);
  });

  it(`blocks agent message number ${MAX_AGENT_MESSAGES_PER_CALL + 1}`, async () => {
    mockCustomer("Okay.");
    const { user } = await newStudent();
    const call = await startCall({ userId: user.id, scenarioId: "telecom-address-change" });
    for (let i = 1; i <= MAX_AGENT_MESSAGES_PER_CALL; i++) await talk(call.id, user.id, `Message ${i}`);

    await expect(submitAgentTurn({ callId: call.id, userId: user.id, content: "One more" })).rejects.toMatchObject({
      reason: "message_limit",
    });
    expect(await prisma.callMessage.count({ where: { callId: call.id, role: "agent" } })).toBe(
      MAX_AGENT_MESSAGES_PER_CALL,
    );
  });

  it("blocks call number 11 of the day", async () => {
    const { user } = await newStudent();
    for (let i = 0; i < 10; i++) {
      const call = await startCall({ userId: user.id, scenarioId: "telecom-address-change" });
      await endCall({ callId: call.id, userId: user.id });
    }
    await expect(startCall({ userId: user.id, scenarioId: "telecom-address-change" })).rejects.toMatchObject({
      reason: "daily_limit",
    });
  });

  it("counts the daily limit in the academy's time zone", async () => {
    const academy = await createAcademy({ dailyCallLimit: 1, timezone: "America/Bogota" });
    const user = await createUser({ academyId: academy.id });
    // 23:00 in Bogota on Nov 18 (04:00 UTC Nov 19), then 08:00 in Bogota on Nov 19.
    const lateNight = new Date("2026-11-19T04:00:00Z");
    const nextMorning = new Date("2026-11-19T13:00:00Z");
    const first = await startCall({ userId: user.id, scenarioId: "telecom-address-change", now: lateNight });
    await endCall({ callId: first.id, userId: user.id, now: lateNight });
    await expect(
      startCall({ userId: user.id, scenarioId: "telecom-address-change", now: new Date("2026-11-19T04:30:00Z") }),
    ).rejects.toMatchObject({ reason: "daily_limit" });
    await expect(
      startCall({ userId: user.id, scenarioId: "telecom-address-change", now: nextMorning }),
    ).resolves.toBeDefined();
  });

  it("applies a change in the academy limit immediately (task 12)", async () => {
    const { academy, user } = await newStudent({ dailyCallLimit: 1 });
    const call = await startCall({ userId: user.id, scenarioId: "telecom-address-change" });
    await endCall({ callId: call.id, userId: user.id });
    await expect(startCall({ userId: user.id, scenarioId: "telecom-address-change" })).rejects.toMatchObject({
      reason: "daily_limit",
    });
    await prisma.academy.update({ where: { id: academy.id }, data: { dailyCallLimit: 2 } });
    await expect(startCall({ userId: user.id, scenarioId: "telecom-address-change" })).resolves.toBeDefined();
  });

  it("does not let a student play a locked scenario", async () => {
    const { user } = await newStudent({ xpTotal: 0 });
    await expect(startCall({ userId: user.id, scenarioId: "telecom-duplicate-charge" })).rejects.toMatchObject({
      reason: "locked",
    });
    const junior = await newStudent({ xpTotal: 500 });
    await expect(startCall({ userId: junior.user.id, scenarioId: "telecom-duplicate-charge" })).resolves.toBeDefined();
    await expect(
      startCall({ userId: junior.user.id, scenarioId: "techsupport-internet-down-again" }),
    ).rejects.toBeInstanceOf(CallError);
  });

  it("allows only one open call at a time", async () => {
    const { user } = await newStudent();
    const open = await startCall({ userId: user.id, scenarioId: "telecom-address-change" });
    await expect(startCall({ userId: user.id, scenarioId: "banking-balance-inquiry" })).rejects.toMatchObject({
      reason: "call_in_progress",
      callId: open.id,
    });
  });

  it("marks calls without activity for 30 minutes as abandoned (RF-13)", async () => {
    mockCustomer("Hi.");
    const { user } = await newStudent();
    const start = new Date(Date.now() - 31 * 60 * 1000);
    const call = await startCall({ userId: user.id, scenarioId: "telecom-address-change", now: start });

    await expect(submitAgentTurn({ callId: call.id, userId: user.id, content: "Hello?" })).rejects.toMatchObject({
      reason: "abandoned",
    });
    const saved = await prisma.call.findUniqueOrThrow({ where: { id: call.id } });
    expect(saved.status).toBe("abandoned");
    // It still counts towards the daily limit.
    expect(await prisma.call.count({ where: { userId: user.id } })).toBe(1);
  });

  it("closes stale calls in bulk without a cron job", async () => {
    const { user } = await newStudent();
    const call = await startCall({
      userId: user.id,
      scenarioId: "telecom-address-change",
      now: new Date(Date.now() - 40 * 60_000),
    });
    expect(await markStaleCallsAbandoned(new Date(), user.id)).toBe(1);
    expect((await prisma.call.findUniqueOrThrow({ where: { id: call.id } })).status).toBe("abandoned");
  });

  it("rolls the turn back when the customer model fails", async () => {
    mockCustomer(() => {
      throw new Error("provider down");
    });
    const { user } = await newStudent();
    const call = await startCall({ userId: user.id, scenarioId: "telecom-address-change" });
    const { saved } = await talk(call.id, user.id, "Hello?");
    expect(saved).toBeNull();
    const after = await prisma.call.findUniqueOrThrow({ where: { id: call.id }, include: { messages: true } });
    expect(after.agentTurns).toBe(0);
    expect(after.messages).toHaveLength(0);
  });

  it("does not let another user write in the call", async () => {
    mockCustomer();
    const { user } = await newStudent();
    const intruder = await newStudent();
    const call = await startCall({ userId: user.id, scenarioId: "telecom-address-change" });
    await expect(submitAgentTurn({ callId: call.id, userId: intruder.user.id, content: "Hi" })).rejects.toMatchObject({
      code: "forbidden",
    });
  });

  it("saves spoken turns as voice and passes them to the customer as plain text (v1.2.0)", async () => {
    const model = mockCustomer("Okay.");
    const { user } = await newStudent();
    const call = await startCall({ userId: user.id, scenarioId: "telecom-address-change" });

    const spoken = await submitAgentTurn({
      callId: call.id,
      userId: user.id,
      content: "Thank you for calling SkyLink Mobile",
      inputMode: "voice",
    });
    await readAll(spoken.textStream);
    expect(await spoken.completion).toBe("Okay.");
    await talk(call.id, user.id, "Can I have your account number?");

    const messages = await prisma.callMessage.findMany({ where: { callId: call.id }, orderBy: { seq: "asc" } });
    expect(messages.map((m) => [m.role, m.inputMode])).toEqual([
      ["agent", "voice"],
      ["customer", "text"],
      ["agent", "text"],
      ["customer", "text"],
    ]);
    // The engine is the same for voice (RNF-06): the customer model only sees text turns.
    const firstPrompt = model.doStreamCalls[0].prompt.filter((m) => m.role === "user");
    expect(JSON.stringify(firstPrompt)).toContain("Thank you for calling SkyLink Mobile");
  });

  it("ends calls: with messages they wait for evaluation, empty ones are abandoned", async () => {
    mockCustomer();
    const { user } = await newStudent();
    const empty = await startCall({ userId: user.id, scenarioId: "telecom-address-change" });
    expect((await endCall({ callId: empty.id, userId: user.id })).status).toBe("abandoned");

    const call = await startCall({ userId: user.id, scenarioId: "telecom-address-change" });
    await talk(call.id, user.id, "Hello");
    expect((await endCall({ callId: call.id, userId: user.id })).status).toBe("eval_pending");
    await expect(submitAgentTurn({ callId: call.id, userId: user.id, content: "Hi again" })).rejects.toMatchObject({
      reason: "not_in_progress",
    });
  });
});
