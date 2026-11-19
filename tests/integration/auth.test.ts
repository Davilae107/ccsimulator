import { afterAll, describe, expect, it } from "vitest";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { changeOwnPassword, registerWithInviteCode } from "@/lib/services/registration";
import { resetUserPassword, setUserActive } from "@/lib/services/management";
import { actorOf, createAcademy, createUser, uid } from "./helpers";

let ipCounter = 1;
function nextIp() {
  ipCounter += 1;
  return `10.1.${Math.floor(ipCounter / 250)}.${ipCounter % 250}`;
}

async function login(username: string, password: string, ip = nextIp()) {
  return auth.handler(
    new Request("http://localhost:3000/api/auth/sign-in/username", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": ip, origin: "http://localhost:3000" },
      body: JSON.stringify({ username, password }),
    }),
  );
}

async function createCode(
  academyId: string,
  data: Partial<{
    maxUses: number;
    uses: number;
    expiresAt: Date | null;
    active: boolean;
    role: "student" | "teacher";
  }> = {},
) {
  return prisma.inviteCode.create({
    data: {
      code: uid("CODE-").toUpperCase(),
      academyId,
      role: data.role ?? "student",
      maxUses: data.maxUses ?? 5,
      uses: data.uses ?? 0,
      expiresAt: data.expiresAt === undefined ? new Date(Date.now() + 86_400_000) : data.expiresAt,
      active: data.active ?? true,
    },
  });
}

afterAll(async () => {
  await prisma.$disconnect();
});

describe("registration with an invitation code (task 2)", () => {
  it("creates the user in the code's academy with the code's role and consumes one use", async () => {
    const academy = await createAcademy();
    const code = await createCode(academy.id, { role: "teacher" });
    const username = uid("Reg");
    const user = await registerWithInviteCode({
      code: code.code.toLowerCase(),
      username,
      displayName: "Ana",
      password: "Password-123",
    });

    expect(user.username).toBe(username.toLowerCase());
    expect(user.academyId).toBe(academy.id);
    expect(user.role).toBe("teacher");
    expect((await prisma.inviteCode.findUniqueOrThrow({ where: { id: code.id } })).uses).toBe(1);

    const res = await login(username, "Password-123");
    expect(res.status).toBe(200);
    expect(res.headers.get("set-cookie")).toContain("better-auth.session_token");
  });

  it.each([
    ["expired", { expiresAt: new Date(Date.now() - 1000) }],
    ["exhausted", { maxUses: 2, uses: 2 }],
    ["inactive", { active: false }],
  ] as const)("rejects a %s code", async (reason, data) => {
    const academy = await createAcademy();
    const code = await createCode(academy.id, data);
    await expect(
      registerWithInviteCode({ code: code.code, username: uid("u"), displayName: "X", password: "Password-123" }),
    ).rejects.toMatchObject({ code: reason });
  });

  it("rejects a code that does not exist", async () => {
    await expect(
      registerWithInviteCode({
        code: "CC-NOPE0-NOPE0",
        username: uid("u"),
        displayName: "X",
        password: "Password-123",
      }),
    ).rejects.toMatchObject({ code: "not_found" });
  });

  it("rejects a duplicated username (case-insensitive) without using the code", async () => {
    const academy = await createAcademy();
    const code = await createCode(academy.id);
    const username = uid("dup");
    await registerWithInviteCode({ code: code.code, username, displayName: "A", password: "Password-123" });
    await expect(
      registerWithInviteCode({
        code: code.code,
        username: username.toUpperCase(),
        displayName: "B",
        password: "Password-123",
      }),
    ).rejects.toMatchObject({ code: "username_taken" });
    expect((await prisma.inviteCode.findUniqueOrThrow({ where: { id: code.id } })).uses).toBe(1);
  });

  it("lets only one person take the last use of a code", async () => {
    const academy = await createAcademy();
    const code = await createCode(academy.id, { maxUses: 1 });
    const results = await Promise.allSettled(
      [1, 2, 3].map(() =>
        registerWithInviteCode({ code: code.code, username: uid("race"), displayName: "R", password: "Password-123" }),
      ),
    );
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const rejected = results.filter((r): r is PromiseRejectedResult => r.status === "rejected");
    expect(rejected.every((r) => r.reason instanceof AppError && r.reason.code === "exhausted")).toBe(true);
    expect((await prisma.inviteCode.findUniqueOrThrow({ where: { id: code.id } })).uses).toBe(1);
  });
});

describe("login (RF-04)", () => {
  it("rejects a wrong password", async () => {
    const academy = await createAcademy();
    const user = await createUser({ academyId: academy.id, password: "Correct-pass-1" });
    expect((await login(user.username, "wrong-password")).status).toBe(401);
  });

  it("limits login attempts: the 6th attempt in a minute is blocked", async () => {
    const academy = await createAcademy();
    const user = await createUser({ academyId: academy.id, password: "Correct-pass-1" });
    const ip = nextIp();
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) statuses.push((await login(user.username, "wrong-password", ip)).status);
    expect(statuses.slice(0, 5).every((s) => s === 401)).toBe(true);
    expect(statuses[5]).toBe(429);
    // Even the right password is blocked from that IP until the window ends.
    expect((await login(user.username, "Correct-pass-1", ip)).status).toBe(429);
  });

  it("blocks deactivated users", async () => {
    const academy = await createAcademy();
    const teacher = await createUser({ academyId: academy.id, role: "teacher" });
    const student = await createUser({ academyId: academy.id, password: "Correct-pass-1" });
    expect((await login(student.username, "Correct-pass-1")).status).toBe(200);
    expect(await prisma.session.count({ where: { userId: student.id } })).toBe(1);

    await setUserActive(actorOf(teacher), student.id, false);
    expect(await prisma.session.count({ where: { userId: student.id } })).toBe(0);
    expect((await login(student.username, "Correct-pass-1")).status).toBe(403);
  });
});

describe("temporary password flow (RF-05, task 3)", () => {
  it("resets the password, forces a change, and accepts the new one", async () => {
    const academy = await createAcademy();
    const teacher = await createUser({ academyId: academy.id, role: "teacher" });
    const student = await createUser({ academyId: academy.id, password: "Old-password-1" });
    await login(student.username, "Old-password-1");

    const temporary = await resetUserPassword(actorOf(teacher), student.id);
    const after = await prisma.user.findUniqueOrThrow({ where: { id: student.id } });
    expect(after.mustChangePassword).toBe(true);
    expect(await prisma.session.count({ where: { userId: student.id } })).toBe(0);

    expect((await login(student.username, "Old-password-1")).status).toBe(401);
    expect((await login(student.username, temporary)).status).toBe(200);

    await expect(
      changeOwnPassword({ userId: student.id, currentPassword: "not-the-temp", newPassword: "New-password-1" }),
    ).rejects.toMatchObject({ code: "wrong_password" });
    await changeOwnPassword({ userId: student.id, currentPassword: temporary, newPassword: "New-password-1" });

    expect((await prisma.user.findUniqueOrThrow({ where: { id: student.id } })).mustChangePassword).toBe(false);
    expect((await login(student.username, temporary)).status).toBe(401);
    expect((await login(student.username, "New-password-1")).status).toBe(200);
  });
});
