import { randomInt } from "node:crypto";
import { hashPassword, verifyPassword } from "better-auth/crypto";

// Better Auth hashes passwords with scrypt (RNF-01). These helpers use the same
// functions so passwords set here work with Better Auth's sign-in.

export { hashPassword, verifyPassword };

const LOWER = "abcdefghjkmnpqrstuvwxyz";
const UPPER = "ABCDEFGHJKMNPQRSTUVWXYZ";
const DIGITS = "23456789";

/** Readable temporary password like "Tmp-kq7Rm-4xpT" (RF-05). */
export function generateTemporaryPassword(): string {
  const all = LOWER + UPPER + DIGITS;
  const pick = (chars: string) => chars[randomInt(chars.length)];
  const block = (n: number) => Array.from({ length: n }, () => pick(all)).join("");
  return `Tmp-${pick(LOWER)}${pick(UPPER)}${pick(DIGITS)}${block(2)}-${block(4)}`;
}

export function syntheticEmail(username: string): string {
  return `${username}@users.ccsim.invalid`;
}
