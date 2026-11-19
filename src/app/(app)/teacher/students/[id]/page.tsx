import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CallStatusBadge, scoreColor } from "@/components/call-status-badge";
import { LineChart } from "@/components/line-chart";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { NotFoundError, PermissionError } from "@/lib/errors";
import { SCORE_CATEGORIES, SCORE_CATEGORY_LABELS } from "@/lib/game/constants";
import { getRank } from "@/lib/game/ranks";
import { getStudentProgress } from "@/lib/services/management";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Student progress" };

export default async function StudentProgressPage({ params }: PageProps<"/teacher/students/[id]">) {
  const user = await requireRole("teacher", "super_admin");
  const { id } = await params;

  let progress;
  try {
    progress = await getStudentProgress(user, id);
  } catch (error) {
    if (error instanceof NotFoundError || error instanceof PermissionError) notFound();
    throw error;
  }
  const { student, calls, averages, series } = progress;
  const tz = student.academy.timezone;
  const labels = series.map((p) =>
    p.date.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: tz }),
  );

  return (
    <div className="grid gap-6">
      <div>
        <Link
          href={user.role === "super_admin" ? `/teacher?academy=${student.academyId}` : "/teacher"}
          className="text-sm text-muted-foreground hover:underline"
        >
          ← All students
        </Link>
        <h1 className="mt-1 text-2xl font-semibold">{student.displayName}</h1>
        <p className="text-muted-foreground">
          @{student.username} · {student.academy.name} · {getRank(student.xpTotal).name} ({student.xpTotal} XP)
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader>
            <CardDescription>Calls</CardDescription>
            <CardTitle className="text-xl" data-testid="calls-count">
              {calls.length}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">{averages.count} evaluated</CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Average score</CardDescription>
            <CardTitle className="text-xl" data-testid="average-overall">
              {averages.overall ?? "—"}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Streak</CardDescription>
            <CardTitle className="text-xl">{student.currentStreak} days</CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Average by category</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-5">
          {SCORE_CATEGORIES.map((c) => {
            const value = averages.categories[c];
            return (
              <div key={c} className="rounded-lg border p-3" data-testid={`average-${c}`}>
                <div className="text-xs text-muted-foreground">{SCORE_CATEGORY_LABELS[c]}</div>
                <div className={`text-xl font-semibold ${value !== null ? scoreColor(value) : ""}`}>{value ?? "—"}</div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Evolution</CardTitle>
          <CardDescription>Overall score and grammar for each evaluated call.</CardDescription>
        </CardHeader>
        <CardContent>
          {series.length < 2 ? (
            <p className="text-sm text-muted-foreground">The chart appears after 2 evaluated calls.</p>
          ) : (
            <LineChart
              labels={labels}
              series={[
                { label: "Overall", color: "var(--chart-1)", values: series.map((p) => p.overall) },
                { label: "Grammar", color: "var(--chart-2)", values: series.map((p) => Number(p.scores.grammar ?? 0)) },
              ]}
            />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Calls</CardTitle>
        </CardHeader>
        <CardContent>
          {calls.length === 0 ? (
            <p className="text-sm text-muted-foreground">No calls yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Scenario</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Score</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[...calls].reverse().map((call) => (
                  <TableRow key={call.id}>
                    <TableCell className="whitespace-nowrap">
                      {call.startedAt.toLocaleDateString("en-US", { dateStyle: "medium", timeZone: tz })}
                    </TableCell>
                    <TableCell>
                      <Link href={`/call/${call.id}/results`} className="font-medium hover:underline">
                        {call.scenario.title}
                      </Link>
                      <div className="text-xs text-muted-foreground">Level {call.scenario.difficulty}</div>
                    </TableCell>
                    <TableCell>
                      <CallStatusBadge status={call.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      {call.evaluation ? (
                        <span className={`font-semibold ${scoreColor(call.evaluation.overallScore)}`}>
                          {call.evaluation.overallScore}
                        </span>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
