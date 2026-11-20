import { Coins, Flame } from "lucide-react";
import type { PlayerStatus } from "@/lib/services/player";

/** XP bar, rank, coins and streak shown in the top bar (task 8). */
export function PlayerStatusBar({ status }: { status: PlayerStatus }) {
  const { rank } = status;
  const pct = Math.round(rank.progress * 100);
  return (
    <div className="flex items-center gap-4 text-sm" data-testid="player-status">
      <div className="hidden min-w-44 sm:block">
        <div className="flex justify-between text-xs">
          <span className="font-medium" data-testid="player-rank">
            {rank.name}
          </span>
          <span className="text-muted-foreground" data-testid="player-xp">
            {status.xp.toLocaleString("en-US")} XP
          </span>
        </div>
        <div
          className="mt-1 h-1.5 overflow-hidden rounded-full bg-primary/10"
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={rank.nextRank ? `Progress to ${rank.nextRank.name}` : "Maximum rank"}
        >
          <div className="h-full rounded-full bg-linear-to-r from-primary to-violet-500" style={{ width: `${pct}%` }} />
        </div>
        {rank.nextRank && (
          <div className="mt-0.5 text-[11px] text-muted-foreground">
            {(rank.nextRank.minXp - status.xp).toLocaleString("en-US")} XP to {rank.nextRank.name}
          </div>
        )}
      </div>
      <span className="font-medium sm:hidden">{rank.name}</span>
      <span
        className="flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-800"
        title="CC Coins"
      >
        <Coins className="size-4 text-amber-500" />
        <span data-testid="player-coins">{status.coins}</span>
      </span>
      <span
        className="flex items-center gap-1 rounded-full bg-orange-100 px-2 py-0.5 font-medium text-orange-800"
        title="Daily streak"
      >
        <Flame className="size-4 text-orange-500" />
        {status.streak}
      </span>
    </div>
  );
}
