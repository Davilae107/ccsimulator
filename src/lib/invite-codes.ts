import { randomInt } from "node:crypto";

export type InviteCodeProblem = "not_found" | "inactive" | "expired" | "exhausted" | "academy_inactive";

export const INVITE_CODE_MESSAGES: Record<InviteCodeProblem, string> = {
  not_found: "This invitation code does not exist.",
  inactive: "This invitation code has been deactivated.",
  expired: "This invitation code has expired.",
  exhausted: "This invitation code has no uses left.",
  academy_inactive: "The academy for this code is not active.",
};

export type InviteCodeForCheck = {
  active: boolean;
  expiresAt: Date | null;
  uses: number;
  maxUses: number;
  academy: { active: boolean };
};

/** Validates an invitation code (RF-01, RF-02). */
export function checkInviteCode(
  code: InviteCodeForCheck | null | undefined,
  now: Date,
): { ok: true } | { ok: false; reason: InviteCodeProblem } {
  if (!code) return { ok: false, reason: "not_found" };
  if (!code.active) return { ok: false, reason: "inactive" };
  if (code.expiresAt && code.expiresAt.getTime() <= now.getTime()) return { ok: false, reason: "expired" };
  if (code.uses >= code.maxUses) return { ok: false, reason: "exhausted" };
  if (!code.academy.active) return { ok: false, reason: "academy_inactive" };
  return { ok: true };
}

export function normalizeInviteCode(input: string): string {
  return input.trim().toUpperCase();
}

// No 0/O or 1/I/L, so codes are easy to read aloud and type.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** Random code like "CC-7KQ4-M9TX" (about 50 bits of entropy). */
export function generateInviteCode(): string {
  const pick = (n: number) => Array.from({ length: n }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  return `CC-${pick(5)}-${pick(5)}`;
}
