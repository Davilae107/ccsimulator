import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Coins, Flame, PhoneCall, Trophy } from "lucide-react";
import { CallStatusBadge, scoreColor } from "@/components/call-status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { getActiveCall } from "@/lib/calls/engine";
import { prisma } from "@/lib/db";
import { DIFFICULTY_LEVELS, type Difficulty } from "@/lib/game/constants";
import { getPlayerStatus } from "@/lib/services/player";
import { homePathFor, requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const user = await requireUser();
  if (user.role !== "student") redirect(homePathFor(user.role));

  const now = new Date();
  const [status, activeCall, recentCalls, badgeCount] = await Promise.all([
    getPlayerStatus(user, now),
    getActiveCall(user.id, now),
    prisma.call.findMany({
      where: { userId: user.id },
      orderBy: { startedAt: "desc" },
      take: 5,
      include: {
        scenario: { select: { title: true, difficulty: true } },
        evaluation: { select: { overallScore: true } },
      },
    }),
    prisma.userBadge.count({ where: { userId: user.id } }),
  ]);
  const level = DIFFICULTY_LEVELS[status.maxDifficulty as Difficulty];

  return (
    <div className="grid gap-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold">Welcome back, {user.displayName}</h1>
          <p className="text-muted-foreground">
            {user.academy.name} · Levels unlocked up to {status.maxDifficulty} ({level.name}, {level.cefr})
          </p>
        </div>
        <Button asChild size="lg">
          <Link href="/play">
            <PhoneCall />
            Take a call
          </Link>
        </Button>
      </div>

      {activeCall && (
        <Alert>
          <PhoneCall />
          <AlertTitle>You have a call in progress</AlertTitle>
          <AlertDescription>
            <span>
              {activeCall.scenario.title}.{" "}
              <Link className="font-medium text-primary underline" href={`/call/${activeCall.id}`}>
                Go back to the call
              </Link>
            </span>
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader>
            <CardDescription>Rank</CardDescription>
            <CardTitle className="text-xl">{status.rank.name}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2">
            <Progress value={status.rank.progress * 100} />
            <p className="text-xs text-muted-foreground">
              {status.xp.toLocaleString("en-US")} XP
              {status.rank.nextRank &&
                ` · ${status.rank.nextRank.minXp.toLocaleString("en-US")} for ${status.rank.nextRank.name}`}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Calls today</CardDescription>
            <CardTitle className="text-xl">
              {status.callsToday} / {status.dailyLimit}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            The first evaluated call of the day gives +25 XP.
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription className="flex items-center gap-1">
              <Flame className="size-4 text-orange-500" /> Streak
            </CardDescription>
            <CardTitle className="text-xl">{status.streak} days</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">Play every day to keep it going.</CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription className="flex items-center gap-1">
              <Coins className="size-4 text-amber-500" /> CC Coins
            </CardDescription>
            <CardTitle className="text-xl">{status.coins}</CardTitle>
          </CardHeader>
          <CardContent className="flex items-center gap-1 text-xs text-muted-foreground">
            <Trophy className="size-3.5" /> {badgeCount} badges earned ·{" "}
            <Link href="/profile" className="text-primary underline-offset-4 hover:underline">
              see all
            </Link>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent calls</CardTitle>
        </CardHeader>
        <CardContent>
          {recentCalls.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No calls yet. Pick a level 1 scenario and greet your first customer!
            </p>
          ) : (
            <ul className="divide-y">
              {recentCalls.map((call) => (
                <li key={call.id} className="flex items-center justify-between gap-3 py-2">
                  <Link
                    href={call.status === "in_progress" ? `/call/${call.id}` : `/call/${call.id}/results`}
                    className="min-w-0 flex-1 truncate hover:underline"
                  >
                    {call.scenario.title}
                    <span className="ml-2 text-xs text-muted-foreground">Level {call.scenario.difficulty}</span>
                  </Link>
                  {call.evaluation ? (
                    <span className={`font-semibold ${scoreColor(call.evaluation.overallScore)}`}>
                      {call.evaluation.overallScore}
                    </span>
                  ) : (
                    <CallStatusBadge status={call.status} />
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
