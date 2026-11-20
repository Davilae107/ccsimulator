import Link from "next/link";
import { BrandMark } from "@/components/brand-mark";
import { NavLinks } from "@/components/nav-links";
import { NotificationToaster } from "@/components/notification-toaster";
import { PlayerStatusBar } from "@/components/player-status";
import { UserMenu } from "@/components/user-menu";
import { getPlayerStatus, getUnreadNotifications } from "@/lib/services/player";
import { homePathFor, requireUser } from "@/lib/session";

const ROLE_LABELS = { super_admin: "Super admin", teacher: "Teacher", student: "Student" } as const;

const LINKS = {
  student: [
    { href: "/dashboard", label: "Dashboard" },
    { href: "/play", label: "Play" },
    { href: "/history", label: "History" },
    { href: "/leaderboard", label: "Leaderboard" },
    { href: "/profile", label: "Profile" },
  ],
  teacher: [
    { href: "/teacher", label: "My students" },
    { href: "/leaderboard", label: "Leaderboard" },
  ],
  super_admin: [
    { href: "/admin", label: "Admin" },
    { href: "/teacher", label: "Users & codes" },
    { href: "/leaderboard", label: "Leaderboard" },
  ],
} as const;

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const [status, notifications] = await Promise.all([
    user.role === "student" ? getPlayerStatus(user) : null,
    getUnreadNotifications(user.id),
  ]);

  return (
    <div className="flex flex-1 flex-col">
      <header className="sticky top-0 z-30 border-b border-primary/10 bg-card/85 shadow-sm shadow-primary/5 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-2">
          <div className="flex items-center justify-between gap-4">
            <Link href={homePathFor(user.role)} className="flex items-center gap-2 font-semibold">
              <BrandMark />
              <span className="hidden sm:inline">CC Simulator</span>
            </Link>
            <div className="flex items-center gap-3">
              {status && <PlayerStatusBar status={status} />}
              <UserMenu displayName={user.displayName} username={user.username} roleLabel={ROLE_LABELS[user.role]} />
            </div>
          </div>
          <NavLinks links={[...LINKS[user.role]]} />
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
      <NotificationToaster
        notifications={notifications.map((n) => ({ id: n.id, type: n.type, title: n.title, body: n.body }))}
      />
    </div>
  );
}
