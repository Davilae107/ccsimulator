import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Coins, Medal, PhoneCall, TrendingUp } from "lucide-react";
import { CallStatusBadge, scoreColor } from "@/components/call-status-badge";
import { Transcript } from "@/components/transcript";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { translationSchema } from "@/lib/ai/translator";
import { NotFoundError, PermissionError } from "@/lib/errors";
import { getCallDetail } from "@/lib/services/management";
import type { RewardsSummary } from "@/lib/services/rewards";
import { requireUser } from "@/lib/session";
import { FeedbackView, type FeedbackData } from "./feedback-view";
import { RetryEvaluationButton } from "./retry-evaluation-button";

export const metadata: Metadata = { title: "Call results" };
export const maxDuration = 120;

export default async function ResultsPage({ params }: PageProps<"/call/[id]/results">) {
  const user = await requireUser();
  const { id } = await params;

  let call;
  try {
    call = await getCallDetail(user, id);
  } catch (error) {
    if (error instanceof NotFoundError || error instanceof PermissionError) notFound();
    throw error;
  }

  const isOwner = call.userId === user.id;
  if (call.status === "in_progress" && isOwner) redirect(`/call/${call.id}`);

  const evaluation = call.evaluation;
  const rewards = (evaluation?.rewards ?? null) as RewardsSummary | null;
  const translation = translationSchema.safeParse(evaluation?.translationEs);
  const backHref = isOwner ? "/history" : `/teacher/students/${call.userId}`;

  return (
    <div className="grid gap-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div>
          <Link href={backHref} className="text-sm text-muted-foreground hover:underline">
            ← {isOwner ? "All my calls" : `Back to ${call.user.displayName}`}
          </Link>
          <h1 className="mt-1 text-2xl font-semibold">{call.scenario.title}</h1>
          <p className="text-sm text-muted-foreground">
            {call.scenario.company} · Level {call.scenario.difficulty} ({call.scenario.cefr}) ·{" "}
            {call.startedAt.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })} · {call.agentTurns}{" "}
            agent messages
          </p>
        </div>
        <div className="flex items-center gap-3">
          <CallStatusBadge status={call.status} />
          {evaluation && (
            <div className="text-center">
              <div className={`text-4xl font-bold ${scoreColor(evaluation.overallScore)}`} data-testid="overall-score">
                {evaluation.overallScore}
              </div>
              <div className="text-xs text-muted-foreground">Overall score</div>
            </div>
          )}
        </div>
      </div>

      {call.status === "eval_pending" && (
        <Alert>
          <AlertTitle>Evaluation pending</AlertTitle>
          <AlertDescription className="grid gap-3">
            <p>We couldn&apos;t evaluate this call right now. Your call is saved.</p>
            {isOwner && <RetryEvaluationButton callId={call.id} />}
          </AlertDescription>
        </Alert>
      )}

      {call.status === "abandoned" && (
        <Alert>
          <AlertTitle>Call abandoned</AlertTitle>
          <AlertDescription>
            This call ended without an evaluation (no messages, or 30 minutes without activity). It counts for the daily
            limit and gives no XP.
          </AlertDescription>
        </Alert>
      )}

      {isOwner && rewards && (
        <Card data-testid="rewards">
          <CardHeader>
            <CardTitle>Rewards</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-6 text-sm">
            <span className="flex items-center gap-1.5">
              <TrendingUp className="size-4 text-primary" />
              <strong data-testid="xp-gained">+{rewards.xp} XP</strong>
              {rewards.dailyBonusXp > 0 && (
                <span className="text-muted-foreground">(incl. +{rewards.dailyBonusXp} daily bonus)</span>
              )}
              {rewards.callXp === 0 && (
                <span className="text-muted-foreground">(calls with fewer than 4 messages give no XP)</span>
              )}
            </span>
            <span className="flex items-center gap-1.5">
              <Coins className="size-4 text-amber-500" />
              <strong>+{rewards.coins} CC Coins</strong>
            </span>
            {rewards.rankUp && (
              <span className="flex items-center gap-1.5 font-medium text-primary">
                <Medal className="size-4" /> New rank: {rewards.rankUp.to}!
              </span>
            )}
            {rewards.badges.map((b) => (
              <span key={b.code} className="flex items-center gap-1.5">
                <span aria-hidden>{b.icon}</span> Badge: <strong>{b.name}</strong>
              </span>
            ))}
          </CardContent>
        </Card>
      )}

      {evaluation && (
        <FeedbackView
          callId={call.id}
          canTranslate={isOwner}
          initialTranslation={translation.success ? translation.data : null}
          data={{
            scores: evaluation.scores as FeedbackData["scores"],
            corrections: evaluation.corrections as FeedbackData["corrections"],
            betterPhrases: evaluation.betterPhrases as FeedbackData["betterPhrases"],
            protocolChecklist: evaluation.protocolChecklist as FeedbackData["protocolChecklist"],
            strengths: evaluation.strengths as string[],
            improvements: evaluation.improvements as string[],
            summaryEn: evaluation.summaryEn,
          }}
        />
      )}

      <Card>
        <CardHeader>
          <CardTitle>Transcript</CardTitle>
        </CardHeader>
        <CardContent>
          <Transcript
            agentName={call.user.displayName}
            messages={call.messages.map((m) => ({
              id: m.id,
              role: m.role,
              content: m.content,
              inputMode: m.inputMode,
            }))}
          />
        </CardContent>
      </Card>

      {isOwner && (
        <div className="flex justify-center">
          <Button asChild size="lg">
            <Link href="/play">
              <PhoneCall /> Take another call
            </Link>
          </Button>
        </div>
      )}
    </div>
  );
}
