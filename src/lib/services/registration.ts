import { prisma, isUniqueViolation } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { checkInviteCode, INVITE_CODE_MESSAGES, normalizeInviteCode } from "@/lib/invite-codes";
import { hashPassword, syntheticEmail, verifyPassword } from "@/lib/passwords";

export const USERNAME_TAKEN_MESSAGE = "This username is already taken.";

/**
 * Registration with an invitation code (RF-01, RF-02, RF-03). The code is locked,
 * validated and consumed in the same transaction that creates the user, so two
 * people can't use the last remaining use at the same time.
 */
export async function registerWithInviteCode(input: {
  code: string;
  username: string;
  displayName: string;
  password: string;
  now?: Date;
}) {
  const now = input.now ?? new Date();
  const code = normalizeInviteCode(input.code);
  const username = input.username.toLowerCase();
  const passwordHash = await hashPassword(input.password);

  try {
    return await prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM invite_codes WHERE code = ${code} FOR UPDATE`;
      const invite = locked[0]
        ? await tx.inviteCode.findUnique({ where: { id: locked[0].id }, include: { academy: true } })
        : null;

      const check = checkInviteCode(invite, now);
      if (!check.ok) throw new AppError(check.reason, INVITE_CODE_MESSAGES[check.reason]);
      if (!invite) throw new AppError("not_found", INVITE_CODE_MESSAGES.not_found);

      const existing = await tx.user.findUnique({ where: { username }, select: { id: true } });
      if (existing) throw new AppError("username_taken", USERNAME_TAKEN_MESSAGE);

      const user = await tx.user.create({
        data: {
          username,
          displayName: input.displayName.trim(),
          email: syntheticEmail(username),
          role: invite.role,
          academyId: invite.academyId,
        },
      });
      await tx.account.create({
        data: { accountId: user.id, providerId: "credential", userId: user.id, password: passwordHash },
      });
      await tx.inviteCode.update({ where: { id: invite.id }, data: { uses: { increment: 1 } } });
      return user;
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new AppError("username_taken", USERNAME_TAKEN_MESSAGE);
    throw error;
  }
}

/** Changes the user's own password and clears the "must change password" flag (RF-05). */
export async function changeOwnPassword(input: { userId: string; currentPassword: string; newPassword: string }) {
  const account = await prisma.account.findFirst({
    where: { userId: input.userId, providerId: "credential" },
  });
  if (!account?.password) throw new AppError("no_password", "This account has no password.");
  const valid = await verifyPassword({ hash: account.password, password: input.currentPassword });
  if (!valid) throw new AppError("wrong_password", "The current password is not correct.");

  const hash = await hashPassword(input.newPassword);
  await prisma.$transaction([
    prisma.account.update({ where: { id: account.id }, data: { password: hash } }),
    prisma.user.update({ where: { id: input.userId }, data: { mustChangePassword: false } }),
  ]);
}
