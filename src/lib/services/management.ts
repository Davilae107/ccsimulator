import { prisma, isUniqueViolation } from "@/lib/db";
import { AppError, NotFoundError } from "@/lib/errors";
import { generateInviteCode } from "@/lib/invite-codes";
import { generateTemporaryPassword, hashPassword } from "@/lib/passwords";
import {
  assert,
  canCreateInviteFor,
  canManageAcademy,
  canManageUser,
  canViewCall,
  isSuperAdmin,
  type Actor,
} from "@/lib/permissions";
import type { Role } from "@/generated/prisma/enums";
import { aggregateCosts, averageScores } from "@/lib/game/stats";

// Teacher and super admin operations (tasks 3, 11, 12). Every function receives the
// acting user and checks permissions itself, so no caller can skip the check.

export async function listAcademies(actor: Actor) {
  assert(isSuperAdmin(actor));
  return prisma.academy.findMany({
    orderBy: [{ isGeneral: "desc" }, { name: "asc" }],
    include: { _count: { select: { users: true } } },
  });
}

export async function getAcademy(actor: Actor, academyId: string) {
  assert(canManageAcademy(actor, academyId));
  const academy = await prisma.academy.findUnique({ where: { id: academyId } });
  if (!academy) throw new NotFoundError("Academy not found.");
  return academy;
}

export async function createAcademy(
  actor: Actor,
  input: { name: string; slug: string; timezone: string; dailyCallLimit: number },
) {
  assert(isSuperAdmin(actor));
  try {
    return await prisma.academy.create({ data: input });
  } catch (error) {
    if (isUniqueViolation(error)) throw new AppError("slug_taken", "Another academy already uses this slug.");
    throw error;
  }
}

export async function updateAcademy(
  actor: Actor,
  input: { academyId: string; name: string; timezone: string; dailyCallLimit: number },
) {
  assert(isSuperAdmin(actor));
  const { academyId, ...data } = input;
  return prisma.academy.update({ where: { id: academyId }, data });
}

export async function setAcademyActive(actor: Actor, academyId: string, active: boolean) {
  assert(isSuperAdmin(actor));
  const academy = await prisma.academy.findUnique({ where: { id: academyId } });
  if (!academy) throw new NotFoundError("Academy not found.");
  if (academy.isGeneral && !active) throw new AppError("general", 'The "General" academy is always active.');
  await prisma.$transaction(async (tx) => {
    await tx.academy.update({ where: { id: academyId }, data: { active } });
    if (!active) await tx.session.deleteMany({ where: { user: { academyId } } });
  });
}

export async function listAcademyStudents(actor: Actor, academyId: string) {
  assert(canManageAcademy(actor, academyId));
  const roles: Role[] = isSuperAdmin(actor) ? ["student", "teacher"] : ["student"];
  const users = await prisma.user.findMany({
    where: { academyId, role: { in: roles } },
    orderBy: [{ role: "asc" }, { displayName: "asc" }],
    select: {
      id: true,
      username: true,
      displayName: true,
      role: true,
      active: true,
      xpTotal: true,
      coins: true,
      currentStreak: true,
      lastPlayedOn: true,
      mustChangePassword: true,
      createdAt: true,
      _count: { select: { calls: { where: { status: "completed" } } } },
    },
  });
  return users;
}

async function loadManagedUser(actor: Actor, userId: string) {
  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true, academyId: true, username: true },
  });
  if (!target) throw new NotFoundError("User not found.");
  assert(canManageUser(actor, target));
  return target;
}

/** Deactivating a user also ends their sessions (task 3). */
export async function setUserActive(actor: Actor, userId: string, active: boolean) {
  await loadManagedUser(actor, userId);
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { active } });
    if (!active) await tx.session.deleteMany({ where: { userId } });
  });
}

/** Sets a temporary password the user must change at the next login (RF-05). */
export async function resetUserPassword(actor: Actor, userId: string): Promise<string> {
  await loadManagedUser(actor, userId);
  const temporaryPassword = generateTemporaryPassword();
  const hash = await hashPassword(temporaryPassword);
  await prisma.$transaction(async (tx) => {
    const account = await tx.account.findFirst({ where: { userId, providerId: "credential" } });
    if (account) {
      await tx.account.update({ where: { id: account.id }, data: { password: hash } });
    } else {
      await tx.account.create({ data: { userId, accountId: userId, providerId: "credential", password: hash } });
    }
    await tx.user.update({ where: { id: userId }, data: { mustChangePassword: true } });
    await tx.session.deleteMany({ where: { userId } });
  });
  return temporaryPassword;
}

export async function listInviteCodes(actor: Actor, academyId: string) {
  assert(canManageAcademy(actor, academyId));
  return prisma.inviteCode.findMany({
    where: { academyId, ...(isSuperAdmin(actor) ? {} : { role: "student" }) },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}

export async function createInviteCodeFor(
  actor: Actor,
  input: { academyId: string; role: Role; maxUses: number; expiresInDays: number; now?: Date },
) {
  assert(canCreateInviteFor(actor, input.academyId, input.role));
  const academy = await prisma.academy.findUnique({ where: { id: input.academyId } });
  if (!academy?.active) throw new AppError("academy_inactive", "The academy is not active.");
  const now = input.now ?? new Date();
  const expiresAt = new Date(now.getTime() + input.expiresInDays * 24 * 60 * 60 * 1000);

  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await prisma.inviteCode.create({
        data: {
          code: generateInviteCode(),
          academyId: input.academyId,
          role: input.role,
          maxUses: input.maxUses,
          expiresAt,
          createdById: actor.id,
        },
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
    }
  }
  throw new AppError("code_collision", "Could not generate a unique code. Try again.");
}

export async function setInviteCodeActive(actor: Actor, codeId: string, active: boolean) {
  const code = await prisma.inviteCode.findUnique({ where: { id: codeId } });
  if (!code) throw new NotFoundError("Code not found.");
  assert(canCreateInviteFor(actor, code.academyId, code.role));
  await prisma.inviteCode.update({ where: { id: codeId }, data: { active } });
}

/** Progress of one student for the teacher panel (RF-27, task 11). */
export async function getStudentProgress(actor: Actor, studentId: string) {
  const student = await prisma.user.findUnique({
    where: { id: studentId },
    include: { academy: { select: { id: true, name: true, timezone: true } } },
  });
  if (!student) throw new NotFoundError("Student not found.");
  assert(canManageAcademy(actor, student.academyId) && student.role === "student");

  const calls = await prisma.call.findMany({
    where: { userId: studentId },
    orderBy: { startedAt: "asc" },
    include: {
      scenario: { select: { title: true, difficulty: true, industry: true } },
      evaluation: { select: { scores: true, overallScore: true } },
    },
  });
  const evaluated = calls.filter((c) => c.evaluation);
  const averages = averageScores(evaluated.map((c) => c.evaluation!));
  return {
    student,
    calls,
    averages,
    series: evaluated.map((c) => ({
      callId: c.id,
      date: c.startedAt,
      overall: c.evaluation!.overallScore,
      scores: c.evaluation!.scores as Record<string, number>,
    })),
  };
}

/** A call with its transcript and evaluation, for the owner, their teacher or the super admin. */
export async function getCallDetail(actor: Actor, callId: string) {
  const call = await prisma.call.findUnique({
    where: { id: callId },
    include: {
      scenario: true,
      messages: { orderBy: { seq: "asc" } },
      evaluation: true,
      user: { select: { id: true, displayName: true, username: true } },
    },
  });
  if (!call) throw new NotFoundError("Call not found.");
  assert(canViewCall(actor, call));
  return call;
}

/** Tokens and cost per academy and month (RF-28, task 12). */
export async function getCostReport(actor: Actor) {
  assert(isSuperAdmin(actor));
  const calls = await prisma.call.findMany({
    select: {
      academyId: true,
      startedAt: true,
      tokensIn: true,
      tokensOut: true,
      costUsd: true,
      academy: { select: { name: true } },
    },
  });
  return aggregateCosts(
    calls.map((c) => ({
      academyId: c.academyId,
      academyName: c.academy.name,
      startedAt: c.startedAt,
      tokensIn: c.tokensIn,
      tokensOut: c.tokensOut,
      costUsd: Number(c.costUsd),
    })),
  );
}
