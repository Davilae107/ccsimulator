import type { Role } from "@/generated/prisma/enums";
import { PermissionError } from "./errors";

// Authorization rules, checked on the server in every action (RNF-01).

export type Actor = { id: string; role: Role; academyId: string };

export function isSuperAdmin(actor: Actor): boolean {
  return actor.role === "super_admin";
}

/** Super admins manage every academy; teachers only their own. */
export function canManageAcademy(actor: Actor, academyId: string): boolean {
  if (actor.role === "super_admin") return true;
  return actor.role === "teacher" && actor.academyId === academyId;
}

/** Teachers manage students of their academy. Super admins manage teachers and students. */
export function canManageUser(actor: Actor, target: { id: string; role: Role; academyId: string }): boolean {
  if (actor.id === target.id) return false;
  if (actor.role === "super_admin") return target.role !== "super_admin";
  return actor.role === "teacher" && target.role === "student" && target.academyId === actor.academyId;
}

export function canViewCall(actor: Actor, call: { userId: string; academyId: string }): boolean {
  return actor.id === call.userId || canManageAcademy(actor, call.academyId);
}

/** Which roles an actor may hand out with invitation codes. */
export function canCreateInviteFor(actor: Actor, academyId: string, role: Role): boolean {
  if (actor.role === "super_admin") return role === "teacher" || role === "student";
  return actor.role === "teacher" && actor.academyId === academyId && role === "student";
}

export function assert(condition: boolean, message?: string): asserts condition {
  if (!condition) throw new PermissionError(message);
}
