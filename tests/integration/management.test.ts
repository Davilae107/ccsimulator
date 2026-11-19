import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { PermissionError } from "@/lib/errors";
import {
  createAcademy as createAcademyService,
  createInviteCodeFor,
  getCallDetail,
  getCostReport,
  getStudentProgress,
  listAcademyStudents,
  listInviteCodes,
  resetUserPassword,
  setAcademyActive,
  setUserActive,
  updateAcademy,
} from "@/lib/services/management";
import { actorOf, createAcademy, createEndedCall, createUser, uid } from "./helpers";

let academyA: Awaited<ReturnType<typeof createAcademy>>;
let academyB: Awaited<ReturnType<typeof createAcademy>>;
let teacherA: Awaited<ReturnType<typeof createUser>>;
let studentA: Awaited<ReturnType<typeof createUser>>;
let studentB: Awaited<ReturnType<typeof createUser>>;
let admin: Awaited<ReturnType<typeof createUser>>;

beforeAll(async () => {
  academyA = await createAcademy();
  academyB = await createAcademy();
  teacherA = await createUser({ academyId: academyA.id, role: "teacher" });
  studentA = await createUser({ academyId: academyA.id });
  studentB = await createUser({ academyId: academyB.id, password: "Password-123" });
  admin = await createUser({ academyId: academyA.id, role: "super_admin" });
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("a teacher only sees and manages their own academy (RNF-01)", () => {
  it("lists students of their academy", async () => {
    const students = await listAcademyStudents(actorOf(teacherA), academyA.id);
    expect(students.map((s) => s.id)).toContain(studentA.id);
    expect(students.map((s) => s.id)).not.toContain(studentB.id);
    expect(students.every((s) => s.role === "student")).toBe(true);
  });

  it("cannot list another academy's students", async () => {
    await expect(listAcademyStudents(actorOf(teacherA), academyB.id)).rejects.toBeInstanceOf(PermissionError);
  });

  it("cannot deactivate or reset a student of another academy", async () => {
    await expect(setUserActive(actorOf(teacherA), studentB.id, false)).rejects.toBeInstanceOf(PermissionError);
    await expect(resetUserPassword(actorOf(teacherA), studentB.id)).rejects.toBeInstanceOf(PermissionError);
    const b = await prisma.user.findUniqueOrThrow({ where: { id: studentB.id } });
    expect(b.active).toBe(true);
    expect(b.mustChangePassword).toBe(false);
  });

  it("cannot see another academy's student progress or calls", async () => {
    const call = await createEndedCall({ userId: studentB.id, academyId: academyB.id });
    await expect(getStudentProgress(actorOf(teacherA), studentB.id)).rejects.toBeInstanceOf(PermissionError);
    await expect(getCallDetail(actorOf(teacherA), call.id)).rejects.toBeInstanceOf(PermissionError);
  });

  it("cannot manage invitation codes of another academy or create teacher codes", async () => {
    await expect(listInviteCodes(actorOf(teacherA), academyB.id)).rejects.toBeInstanceOf(PermissionError);
    await expect(
      createInviteCodeFor(actorOf(teacherA), { academyId: academyB.id, role: "student", maxUses: 5, expiresInDays: 7 }),
    ).rejects.toBeInstanceOf(PermissionError);
    await expect(
      createInviteCodeFor(actorOf(teacherA), { academyId: academyA.id, role: "teacher", maxUses: 5, expiresInDays: 7 }),
    ).rejects.toBeInstanceOf(PermissionError);
    const code = await createInviteCodeFor(actorOf(teacherA), {
      academyId: academyA.id,
      role: "student",
      maxUses: 5,
      expiresInDays: 7,
    });
    expect(code.role).toBe("student");
    expect(code.academyId).toBe(academyA.id);
    expect(code.expiresAt!.getTime()).toBeGreaterThan(Date.now() + 6 * 86_400_000);
  });
});

describe("students can't use the panels", () => {
  it("rejects every management action from a student", async () => {
    const actor = actorOf(studentA);
    await expect(listAcademyStudents(actor, academyA.id)).rejects.toBeInstanceOf(PermissionError);
    await expect(
      createInviteCodeFor(actor, { academyId: academyA.id, role: "student", maxUses: 1, expiresInDays: 1 }),
    ).rejects.toBeInstanceOf(PermissionError);
    await expect(getCostReport(actor)).rejects.toBeInstanceOf(PermissionError);
    await expect(
      createAcademyService(actor, { name: "X", slug: uid("x"), timezone: "UTC", dailyCallLimit: 5 }),
    ).rejects.toBeInstanceOf(PermissionError);
  });

  it("only lets a student see their own calls", async () => {
    const own = await createEndedCall({ userId: studentA.id, academyId: academyA.id });
    const other = await createEndedCall({ userId: studentB.id, academyId: academyB.id });
    await expect(getCallDetail(actorOf(studentA), own.id)).resolves.toMatchObject({ id: own.id });
    await expect(getCallDetail(actorOf(studentA), other.id)).rejects.toBeInstanceOf(PermissionError);
    const classmate = await createUser({ academyId: academyA.id });
    await expect(getCallDetail(actorOf(classmate), own.id)).rejects.toBeInstanceOf(PermissionError);
  });
});

describe("super admin (task 3, 12)", () => {
  it("creates academies and teacher codes for any academy", async () => {
    const academy = await createAcademyService(actorOf(admin), {
      name: "Academia Demo",
      slug: uid("demo-"),
      timezone: "America/Mexico_City",
      dailyCallLimit: 5,
    });
    const code = await createInviteCodeFor(actorOf(admin), {
      academyId: academy.id,
      role: "teacher",
      maxUses: 2,
      expiresInDays: 30,
    });
    expect(code.role).toBe("teacher");
    await expect(listAcademyStudents(actorOf(admin), academyB.id)).resolves.toBeDefined();
  });

  it("updates the daily limit", async () => {
    await updateAcademy(actorOf(admin), {
      academyId: academyB.id,
      name: academyB.name,
      timezone: academyB.timezone,
      dailyCallLimit: 3,
    });
    expect((await prisma.academy.findUniqueOrThrow({ where: { id: academyB.id } })).dailyCallLimit).toBe(3);
  });

  it("never deactivates the General academy", async () => {
    const general = await prisma.academy.upsert({
      where: { slug: "general" },
      create: { name: "General", slug: "general", isGeneral: true },
      update: {},
    });
    await expect(setAcademyActive(actorOf(admin), general.id, false)).rejects.toMatchObject({ code: "general" });
  });

  it("sums the cost of calls per academy and month", async () => {
    const academy = await createAcademy();
    const student = await createUser({ academyId: academy.id });
    const c1 = await createEndedCall({ userId: student.id, academyId: academy.id, agentTurns: 1 });
    const c2 = await createEndedCall({ userId: student.id, academyId: academy.id, agentTurns: 1 });
    await prisma.call.update({ where: { id: c1.id }, data: { tokensIn: 20_000, tokensOut: 2_500, costUsd: 0.0123 } });
    await prisma.call.update({ where: { id: c2.id }, data: { tokensIn: 30_000, tokensOut: 3_500, costUsd: 0.0201 } });

    const report = await getCostReport(actorOf(admin));
    const row = report.find((r) => r.academyId === academy.id);
    expect(row).toMatchObject({ calls: 2, tokensIn: 50_000, tokensOut: 6_000 });
    expect(row!.costUsd).toBeCloseTo(0.0324, 6);
  });
});
