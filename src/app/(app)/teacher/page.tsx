import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { prisma } from "@/lib/db";
import { PermissionError } from "@/lib/errors";
import { getRank } from "@/lib/game/ranks";
import { getAcademy, listAcademyStudents, listInviteCodes } from "@/lib/services/management";
import { requireRole } from "@/lib/session";
import { InviteCodeForm } from "./invite-code-form";
import { InviteCodeToggle, ResetPasswordButton, UserActiveToggle } from "./row-actions";

export const metadata: Metadata = { title: "Students" };

export default async function TeacherPage({ searchParams }: PageProps<"/teacher">) {
  const user = await requireRole("teacher", "super_admin");
  const params = await searchParams;
  const requested = typeof params.academy === "string" ? params.academy : null;
  const academyId = user.role === "super_admin" && requested ? requested : user.academyId;

  let academy;
  try {
    academy = await getAcademy(user, academyId);
  } catch (error) {
    if (error instanceof PermissionError) notFound();
    throw error;
  }
  const [students, codes, allAcademies] = await Promise.all([
    listAcademyStudents(user, academy.id),
    listInviteCodes(user, academy.id),
    user.role === "super_admin"
      ? prisma.academy.findMany({ orderBy: [{ isGeneral: "desc" }, { name: "asc" }], select: { id: true, name: true } })
      : Promise.resolve([]),
  ]);
  const now = new Date();

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-2xl font-semibold">{academy.name}</h1>
        <p className="text-muted-foreground">
          Daily limit: {academy.dailyCallLimit} calls per student · Time zone: {academy.timezone}
        </p>
        {allAcademies.length > 1 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {allAcademies.map((a) => (
              <Link
                key={a.id}
                href={`/teacher?academy=${a.id}`}
                className={`rounded-full border px-3 py-1 text-xs ${a.id === academy.id ? "border-primary bg-primary/10 text-primary" : "hover:bg-muted"}`}
              >
                {a.name}
              </Link>
            ))}
          </div>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Invitation codes</CardTitle>
          <CardDescription>
            Share a code so {user.role === "super_admin" ? "users" : "students"} can register in this academy.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <InviteCodeForm academyId={academy.id} allowTeacherRole={user.role === "super_admin"} />
          {codes.length > 0 && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Uses</TableHead>
                  <TableHead className="hidden sm:table-cell">Expires</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {codes.map((code) => {
                  const expired = !!code.expiresAt && code.expiresAt <= now;
                  const usable = code.active && !expired && code.uses < code.maxUses;
                  return (
                    <TableRow key={code.id}>
                      <TableCell className="font-mono">{code.code}</TableCell>
                      <TableCell className="capitalize">{code.role}</TableCell>
                      <TableCell>
                        {code.uses}/{code.maxUses}
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">
                        {code.expiresAt ? code.expiresAt.toLocaleDateString("en-US", { dateStyle: "medium" }) : "Never"}
                      </TableCell>
                      <TableCell>
                        <Badge variant={usable ? "default" : "outline"}>
                          {!code.active
                            ? "Disabled"
                            : expired
                              ? "Expired"
                              : code.uses >= code.maxUses
                                ? "Used up"
                                : "Active"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <InviteCodeToggle codeId={code.id} active={code.active} />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{user.role === "super_admin" ? "Users" : "Students"}</CardTitle>
          <CardDescription>{students.length} registered</CardDescription>
        </CardHeader>
        <CardContent>
          {students.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">Nobody has registered yet. Share an invitation code.</p>
          ) : (
            <Table data-testid="students-table">
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead className="hidden md:table-cell">Rank</TableHead>
                  <TableHead>Calls</TableHead>
                  <TableHead className="hidden md:table-cell">Last call</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {students.map((s) => (
                  <TableRow key={s.id} data-testid={`student-${s.username}`}>
                    <TableCell>
                      {s.role === "student" ? (
                        <Link href={`/teacher/students/${s.id}`} className="font-medium hover:underline">
                          {s.displayName}
                        </Link>
                      ) : (
                        <span className="font-medium">{s.displayName}</span>
                      )}
                      <div className="text-xs text-muted-foreground">
                        @{s.username}
                        {s.role === "teacher" && " · Teacher"}
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      {getRank(s.xpTotal).name}
                      <div className="text-xs text-muted-foreground">{s.xpTotal} XP</div>
                    </TableCell>
                    <TableCell>{s._count.calls}</TableCell>
                    <TableCell className="hidden md:table-cell">
                      {s.lastPlayedOn ? s.lastPlayedOn.toISOString().slice(0, 10) : "—"}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1">
                        <Badge variant={s.active ? "default" : "outline"}>{s.active ? "Active" : "Inactive"}</Badge>
                        {s.mustChangePassword && (
                          <span className="text-[11px] text-muted-foreground">Temp. password</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap justify-end gap-2">
                        <ResetPasswordButton userId={s.id} name={s.displayName} />
                        <UserActiveToggle userId={s.id} active={s.active} name={s.displayName} />
                      </div>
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
