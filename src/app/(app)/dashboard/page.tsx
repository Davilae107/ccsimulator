import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Coins, Flame, Medal, PhoneCall, Trophy, type LucideIcon } from "lucide-react";
import { CallStatusBadge, scoreColor } from "@/components/call-status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { getActiveCall } from "@/lib/calls/engine";
import { prisma } from "@/lib/db";
import { DIFFICULTY_LEVELS, type Difficulty } from "@/lib/game/constants";
import { getPlayerStatus } from "@/lib/services/player";
import { homePathFor, requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Dashboard" };

/** Colored icon in the top-right corner of a stat card. */
function StatIcon({ icon: Icon, className }: { icon: LucideIcon; className: string }) {
  return (
    <CardAction>
      <span aria-hidden className={`flex size-9 items-center justify-center rounded-xl ${className}`}>
        <Icon className="size-5" />
      </span>
    </CardAction>
  );
}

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
      <section className="relative overflow-hidden rounded-2xl bg-linear-to-br from-primary via-indigo-500 to-violet-500 p-6 text-primary-foreground shadow-lg shadow-primary/20 sm:p-8">
        <div aria-hidden className="pointer-events-none absolute -top-16 -right-10 size-56 rounded-full bg-white/10" />
        <div
          aria-hidden
          className="pointer-events-none absolute right-40 -bottom-24 size-44 rounded-full bg-white/10"
        />
        <div className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-2xl font-semibold sm:text-3xl">
              Welcome back, {user.displayName} <span aria-hidden>👋</span>
            </h1>
            <p className="mt-1 text-primary-foreground/85">
              {user.academy.name} · Levels unlocked up to {status.maxDifficulty} ({level.name}, {level.cefr})
            </p>
          </div>
          <Button asChild size="lg" className="bg-card text-primary shadow-md hover:bg-card/90">
            <Link href="/play">
              <PhoneCall />
              Take a call
            </Link>
          </Button>
        </div>
      </section>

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
            <StatIcon icon={Medal} className="bg-primary/10 text-primary" />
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
            <StatIcon icon={PhoneCall} className="bg-sky-100 text-sky-600" />
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            The first evaluated call of the day gives +25 XP.
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Streak</CardDescription>
            <CardTitle className="text-xl">{status.streak} days</CardTitle>
            <StatIcon icon={Flame} className="bg-orange-100 text-orange-600" />
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">Play every day to keep it going.</CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>CC Coins</CardDescription>
            <CardTitle className="text-xl">{status.coins}</CardTitle>
            <StatIcon icon={Coins} className="bg-amber-100 text-amber-600" />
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
                    <span
                      className={`rounded-full bg-muted px-2.5 py-0.5 font-semibold ${scoreColor(call.evaluation.overallScore)}`}
                    >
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
