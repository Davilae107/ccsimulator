import type { Metadata } from "next";
import { Coins, Flame } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { RANKS } from "@/lib/game/constants";
import { getBadgeShelf, getPlayerStatus } from "@/lib/services/player";
import { requireRole } from "@/lib/session";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage() {
  const user = await requireRole("student");
  const [status, badges] = await Promise.all([getPlayerStatus(user), getBadgeShelf(user.id)]);
  const earnedCount = badges.filter((b) => b.earnedAt).length;

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-2xl font-semibold">{user.displayName}</h1>
        <p className="text-muted-foreground">
          @{user.username} · {user.academy.name}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardDescription>Rank</CardDescription>
            <CardTitle className="text-xl" data-testid="profile-rank">
              {status.rank.name}
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2">
            <Progress value={status.rank.progress * 100} />
            <p className="text-xs text-muted-foreground">{status.xp.toLocaleString("en-US")} XP</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription className="flex items-center gap-1">
              <Flame className="size-4 text-orange-500" /> Daily streak
            </CardDescription>
            <CardTitle className="text-xl" data-testid="profile-streak">
              {status.streak} {status.streak === 1 ? "day" : "days"}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Days in a row with at least one evaluated call.
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription className="flex items-center gap-1">
              <Coins className="size-4 text-amber-500" /> CC Coins
            </CardDescription>
            <CardTitle className="text-xl">{status.coins}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Coins can be spent from phase 2 (hints, shop).
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Career path</CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="flex flex-wrap gap-2">
            {RANKS.map((r, i) => (
              <li
                key={r.name}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs",
                  i < status.rank.index && "bg-muted",
                  i === status.rank.index && "border-primary bg-primary text-primary-foreground",
                  i > status.rank.index && "text-muted-foreground",
                )}
              >
                {r.name} · {r.minXp.toLocaleString("en-US")} XP
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            Badges ({earnedCount}/{badges.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="badges">
            {badges.map((b) => (
              <li
                key={b.code}
                data-earned={!!b.earnedAt}
                data-testid={`badge-${b.code}`}
                className={cn("rounded-xl border p-3", !b.earnedAt && "opacity-50 grayscale")}
              >
                <div className="text-2xl" aria-hidden>
                  {b.icon}
                </div>
                <div className="mt-1 font-medium">{b.name}</div>
                <p className="text-xs text-muted-foreground">{b.description}</p>
                <p className="mt-1 text-xs">
                  {b.earnedAt
                    ? `Earned ${b.earnedAt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`
                    : `Locked · +${b.xpReward} XP, +${b.coinReward} coins`}
                </p>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
