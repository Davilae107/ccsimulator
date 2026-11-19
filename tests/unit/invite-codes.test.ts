import { describe, expect, it } from "vitest";
import { checkInviteCode, generateInviteCode, normalizeInviteCode } from "@/lib/invite-codes";

const now = new Date("2026-11-19T12:00:00Z");
const valid = {
  active: true,
  expiresAt: new Date("2026-12-01T00:00:00Z"),
  uses: 2,
  maxUses: 10,
  academy: { active: true },
};

describe("invitation code validation (RF-01, RF-02)", () => {
  it("accepts a valid code", () => {
    expect(checkInviteCode(valid, now)).toEqual({ ok: true });
    expect(checkInviteCode({ ...valid, expiresAt: null }, now)).toEqual({ ok: true });
  });

  it("rejects a code that does not exist", () => {
    expect(checkInviteCode(null, now)).toEqual({ ok: false, reason: "not_found" });
  });

  it("rejects an expired code", () => {
    expect(checkInviteCode({ ...valid, expiresAt: new Date("2026-11-19T11:59:59Z") }, now)).toEqual({
      ok: false,
      reason: "expired",
    });
    expect(checkInviteCode({ ...valid, expiresAt: now }, now)).toEqual({ ok: false, reason: "expired" });
  });

  it("rejects a code with no uses left", () => {
    expect(checkInviteCode({ ...valid, uses: 10 }, now)).toEqual({ ok: false, reason: "exhausted" });
  });

  it("rejects a deactivated code", () => {
    expect(checkInviteCode({ ...valid, active: false }, now)).toEqual({ ok: false, reason: "inactive" });
  });

  it("rejects a code from an inactive academy", () => {
    expect(checkInviteCode({ ...valid, academy: { active: false } }, now)).toEqual({
      ok: false,
      reason: "academy_inactive",
    });
  });
});

describe("invitation code format", () => {
  it("generates readable unique codes", () => {
    const codes = new Set(Array.from({ length: 200 }, generateInviteCode));
    expect(codes.size).toBe(200);
    for (const code of codes) expect(code).toMatch(/^CC-[A-HJKMNP-Z2-9]{5}-[A-HJKMNP-Z2-9]{5}$/);
  });

  it("normalizes user input", () => {
    expect(normalizeInviteCode("  cc-abcde-fghjk ")).toBe("CC-ABCDE-FGHJK");
  });
});
