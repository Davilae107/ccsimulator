import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { markStaleCallsAbandoned } from "@/lib/calls/engine";
import { prisma } from "@/lib/db";
import { DIFFICULTY_LEVELS, MAX_AGENT_MESSAGES_PER_CALL, type Difficulty } from "@/lib/game/constants";
import { parseScenario } from "@/lib/scenarios/types";
import { requireRole } from "@/lib/session";
import { CallRoom } from "./call-room";

export const metadata: Metadata = { title: "Call" };
export const maxDuration = 120;

export default async function CallPage({ params }: PageProps<"/call/[id]">) {
  const user = await requireRole("student");
  const { id } = await params;
  await markStaleCallsAbandoned(new Date(), user.id);

  const call = await prisma.call.findUnique({
    where: { id },
    include: { scenario: true, messages: { orderBy: { seq: "asc" } } },
  });
  if (!call || call.userId !== user.id) notFound();
  if (call.status !== "in_progress") redirect(`/call/${call.id}/results`);

  const scenario = parseScenario(call.scenario);
  const level = DIFFICULTY_LEVELS[scenario.difficulty as Difficulty];

  return (
    <CallRoom
      callId={call.id}
      startedAt={call.startedAt.toISOString()}
      agentName={user.displayName}
      maxTurns={MAX_AGENT_MESSAGES_PER_CALL}
      initialTurns={call.agentTurns}
      initialMessages={call.messages.map((m) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        inputMode: m.inputMode,
      }))}
      brief={{
        title: scenario.title,
        company: scenario.company,
        industry: scenario.industry,
        level: `Level ${scenario.difficulty} · ${level.name} (${level.cefr})`,
        difficulty: scenario.difficulty,
        goals: scenario.goals,
      }}
    />
  );
}
