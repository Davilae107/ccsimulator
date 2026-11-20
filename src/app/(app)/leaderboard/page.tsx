import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { RankingPeriod } from "@/lib/game/dates";
import { getLeaderboard, type LeaderboardScope } from "@/lib/services/leaderboard";
import { requireUser } from "@/lib/session";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Leaderboard" };

const PERIODS: { value: RankingPeriod; label: string }[] = [
  { value: "weekly", label: "This week" },
  { value: "monthly", label: "This month" },
  { value: "all", label: "All time" },
];

const SCOPES: { value: LeaderboardScope; label: string }[] = [
  { value: "academy", label: "My academy" },
  { value: "global", label: "Global" },
];

function pick<T extends string>(value: string | string[] | undefined, options: readonly T[], fallback: T): T {
  const v = Array.isArray(value) ? value[0] : value;
  return options.includes(v as T) ? (v as T) : fallback;
}

function TabLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "rounded-md px-3 py-1.5 text-sm",
        active ? "bg-card font-medium text-primary shadow-sm" : "text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </Link>
  );
}

export default async function LeaderboardPage({ searchParams }: PageProps<"/leaderboard">) {
  const user = await requireUser();
  const params = await searchParams;
  const period = pick(params.period, ["weekly", "monthly", "all"] as const, "weekly");
  const scope = pick(params.scope, ["academy", "global"] as const, "academy");

  const { entries, me, range } = await getLeaderboard({
    viewer: user,
    scope,
    period,
    timeZone: user.academy.timezone,
  });
  const meOutsideTop = me && !entries.some((e) => e.isMe);

  const formatDate = (d: Date) =>
    d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: user.academy.timezone });

  return (
    <div className="grid gap-4">
      <div>
        <h1 className="text-2xl font-semibold">Leaderboard</h1>
        <p className="text-muted-foreground">XP earned in the period. Ties go to whoever got there first.</p>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="flex gap-1 rounded-lg bg-secondary p-1">
          {PERIODS.map((p) => (
            <TabLink key={p.value} href={`/leaderboard?period=${p.value}&scope=${scope}`} active={p.value === period}>
              {p.label}
            </TabLink>
          ))}
        </div>
        <div className="flex gap-1 rounded-lg bg-secondary p-1">
          {SCOPES.map((s) => (
            <TabLink key={s.value} href={`/leaderboard?period=${period}&scope=${s.value}`} active={s.value === scope}>
              {s.label === "My academy" ? user.academy.name : s.label}
            </TabLink>
          ))}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{PERIODS.find((p) => p.value === period)?.label}</CardTitle>
          <CardDescription>
            {range.start && range.end
              ? `${formatDate(range.start)} – ${formatDate(new Date(range.end.getTime() - 1))} (${user.academy.timezone})`
              : "Since the beginning"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {entries.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No XP earned in this period yet.</p>
          ) : (
            <Table data-testid="leaderboard">
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">#</TableHead>
                  <TableHead>Agent</TableHead>
                  {scope === "global" && <TableHead className="hidden sm:table-cell">Academy</TableHead>}
                  <TableHead className="text-right">XP</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[...entries, ...(meOutsideTop && me ? [me] : [])].map((e) => (
                  <TableRow key={e.userId} data-me={e.isMe} className={cn(e.isMe && "bg-primary/10 font-medium")}>
                    <TableCell>{e.position <= 3 ? ["🥇", "🥈", "🥉"][e.position - 1] : e.position}</TableCell>
                    <TableCell>
                      {e.displayName} {e.isMe && <span className="text-xs text-primary">(you)</span>}
                    </TableCell>
                    {scope === "global" && <TableCell className="hidden sm:table-cell">{e.academyName}</TableCell>}
                    <TableCell className="text-right tabular-nums">{e.total.toLocaleString("en-US")}</TableCell>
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
