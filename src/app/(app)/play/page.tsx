import type { Metadata } from "next";
import Link from "next/link";
import { Lock, PhoneCall } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { getActiveCall } from "@/lib/calls/engine";
import { prisma } from "@/lib/db";
import { DIFFICULTY_LEVELS, type Difficulty } from "@/lib/game/constants";
import { parseScenario } from "@/lib/scenarios/types";
import { getPlayerStatus } from "@/lib/services/player";
import { requireRole } from "@/lib/session";
import { StartCallButton } from "./start-call-button";

export const metadata: Metadata = { title: "Play" };

const MOOD_LABEL = { patient: "Patient", neutral: "Calm", frustrated: "Frustrated", angry: "Angry" } as const;

export default async function PlayPage() {
  const user = await requireRole("student");
  const now = new Date();
  const [status, activeCall, rows] = await Promise.all([
    getPlayerStatus(user, now),
    getActiveCall(user.id, now),
    prisma.scenario.findMany({ where: { active: true }, orderBy: [{ difficulty: "asc" }, { title: "asc" }] }),
  ]);
  const scenarios = rows.map(parseScenario);
  const limitReached = status.callsToday >= status.dailyLimit;

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Choose a call</h1>
        <p className="text-muted-foreground">
          Calls today: {status.callsToday} of {status.dailyLimit}. Each call allows up to 20 messages from you.
        </p>
      </div>

      {activeCall && (
        <Alert>
          <PhoneCall />
          <AlertTitle>Call in progress</AlertTitle>
          <AlertDescription>
            <span>
              Finish your call with the {activeCall.scenario.company} customer first.{" "}
              <Link href={`/call/${activeCall.id}`} className="font-medium text-primary underline">
                Resume call
              </Link>
            </span>
          </AlertDescription>
        </Alert>
      )}
      {limitReached && !activeCall && (
        <Alert variant="destructive">
          <AlertTitle>Daily limit reached</AlertTitle>
          <AlertDescription>You used all your calls for today. Come back tomorrow!</AlertDescription>
        </Alert>
      )}

      {([1, 2, 3, 4, 5] as Difficulty[]).map((difficulty) => {
        const level = DIFFICULTY_LEVELS[difficulty];
        const unlocked = difficulty <= status.maxDifficulty;
        const items = scenarios.filter((s) => s.difficulty === difficulty);
        if (items.length === 0) return null;
        return (
          <section key={difficulty} className="grid gap-3" data-testid={`level-${difficulty}`}>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold">
                Level {difficulty} · {level.name}
              </h2>
              <Badge variant="outline">CEFR {level.cefr}</Badge>
              {!unlocked && (
                <Badge variant="secondary">
                  <Lock /> Unlocks at {level.unlockRank}
                </Badge>
              )}
            </div>
            <p className="text-sm text-muted-foreground">{level.customer}.</p>
            <div className="grid gap-4 md:grid-cols-2">
              {items.map((scenario) => (
                <Card
                  key={scenario.id}
                  className={unlocked ? "" : "opacity-60"}
                  data-testid={`scenario-${scenario.id}`}
                >
                  <CardHeader>
                    <CardTitle>{scenario.title}</CardTitle>
                    <CardDescription>
                      {scenario.company} · {scenario.industry} · Customer: {MOOD_LABEL[scenario.persona.mood]}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="text-sm">
                    <p className="font-medium">Your goals</p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-5 text-muted-foreground">
                      {scenario.goals.map((goal) => (
                        <li key={goal}>{goal}</li>
                      ))}
                    </ul>
                  </CardContent>
                  <CardFooter>
                    {unlocked ? (
                      <StartCallButton scenarioId={scenario.id} disabled={limitReached || !!activeCall} />
                    ) : (
                      <p className="flex items-center gap-1 text-sm text-muted-foreground">
                        <Lock className="size-4" /> Reach {level.unlockRank} to play this level.
                      </p>
                    )}
                  </CardFooter>
                </Card>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
