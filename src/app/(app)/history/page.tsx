import type { Metadata } from "next";
import Link from "next/link";
import { CallStatusBadge, scoreColor } from "@/components/call-status-badge";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { markStaleCallsAbandoned } from "@/lib/calls/engine";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "History" };

export default async function HistoryPage() {
  const user = await requireRole("student");
  await markStaleCallsAbandoned(new Date(), user.id);
  const calls = await prisma.call.findMany({
    where: { userId: user.id },
    orderBy: { startedAt: "desc" },
    take: 100,
    include: {
      scenario: { select: { title: true, difficulty: true, industry: true } },
      evaluation: { select: { overallScore: true } },
    },
  });

  return (
    <div className="grid gap-4">
      <div>
        <h1 className="text-2xl font-semibold">My calls</h1>
        <p className="text-muted-foreground">Open a call to see the transcript and the evaluation.</p>
      </div>
      <Card>
        <CardContent>
          {calls.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No calls yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Scenario</TableHead>
                  <TableHead className="hidden sm:table-cell">Level</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Score</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {calls.map((call) => (
                  <TableRow key={call.id}>
                    <TableCell className="whitespace-nowrap">
                      {call.startedAt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                    </TableCell>
                    <TableCell>
                      <Link
                        href={call.status === "in_progress" ? `/call/${call.id}` : `/call/${call.id}/results`}
                        className="font-medium hover:underline"
                      >
                        {call.scenario.title}
                      </Link>
                      <div className="text-xs text-muted-foreground">{call.scenario.industry}</div>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">{call.scenario.difficulty}</TableCell>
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
