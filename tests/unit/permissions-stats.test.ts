import { describe, expect, it } from "vitest";
import { computeCostUsd } from "@/lib/ai/pricing";
import { aggregateCosts, averageScores } from "@/lib/game/stats";
import { canCreateInviteFor, canManageAcademy, canManageUser, canViewCall } from "@/lib/permissions";

const admin = { id: "admin", role: "super_admin" as const, academyId: "general" };
const teacherA = { id: "tA", role: "teacher" as const, academyId: "A" };
const studentA = { id: "sA", role: "student" as const, academyId: "A" };
const studentB = { id: "sB", role: "student" as const, academyId: "B" };

describe("permissions (RNF-01)", () => {
  it("teachers only manage their own academy", () => {
    expect(canManageAcademy(teacherA, "A")).toBe(true);
    expect(canManageAcademy(teacherA, "B")).toBe(false);
    expect(canManageAcademy(admin, "B")).toBe(true);
    expect(canManageAcademy(studentA, "A")).toBe(false);
  });

  it("teachers manage students of their academy, not other teachers", () => {
    expect(canManageUser(teacherA, studentA)).toBe(true);
    expect(canManageUser(teacherA, studentB)).toBe(false);
    expect(canManageUser(teacherA, { id: "t2", role: "teacher", academyId: "A" })).toBe(false);
    expect(canManageUser(studentA, { ...studentA, id: "other" })).toBe(false);
    expect(canManageUser(admin, { id: "t2", role: "teacher", academyId: "A" })).toBe(true);
    expect(canManageUser(admin, admin)).toBe(false);
  });

  it("calls are visible to the owner, their teacher and the super admin", () => {
    const call = { userId: "sA", academyId: "A" };
    expect(canViewCall(studentA, call)).toBe(true);
    expect(canViewCall(teacherA, call)).toBe(true);
    expect(canViewCall(admin, call)).toBe(true);
    expect(canViewCall(studentB, call)).toBe(false);
    expect(canViewCall({ ...studentA, id: "sA2" }, call)).toBe(false);
  });

  it("only the super admin creates teacher codes", () => {
    expect(canCreateInviteFor(teacherA, "A", "student")).toBe(true);
    expect(canCreateInviteFor(teacherA, "A", "teacher")).toBe(false);
    expect(canCreateInviteFor(teacherA, "B", "student")).toBe(false);
    expect(canCreateInviteFor(admin, "B", "teacher")).toBe(true);
    expect(canCreateInviteFor(admin, "B", "super_admin")).toBe(false);
    expect(canCreateInviteFor(studentA, "A", "student")).toBe(false);
  });
});

describe("averages per category (RF-27)", () => {
  it("averages each category over evaluated calls", () => {
    const result = averageScores([
      { scores: { grammar: 60, vocabulary: 70, empathy: 80, protocol: 50, resolution: 90 }, overallScore: 69 },
      { scores: { grammar: 80, vocabulary: 75, empathy: 85, protocol: 75, resolution: 100 }, overallScore: 82 },
    ]);
    expect(result.count).toBe(2);
    expect(result.categories).toEqual({ grammar: 70, vocabulary: 72.5, empathy: 82.5, protocol: 62.5, resolution: 95 });
    expect(result.overall).toBe(75.5);
  });

  it("returns empty averages when there are no evaluations", () => {
    expect(averageScores([])).toEqual({
      count: 0,
      overall: null,
      categories: { grammar: null, vocabulary: null, empathy: null, protocol: null, resolution: null },
    });
  });
});

describe("costs (RF-28)", () => {
  it("prices tokens per model", () => {
    expect(computeCostUsd("claude-haiku-5-5", { inputTokens: 1_000_000, outputTokens: 1_000_000 })).toBe(0.6);
    expect(computeCostUsd("claude-sonnet-5-5", { inputTokens: 10_000, outputTokens: 2_000 })).toBe(0.04);
    expect(computeCostUsd("anthropic/claude-sonnet-5-5", { inputTokens: 10_000, outputTokens: 2_000 })).toBe(0.04);
    expect(computeCostUsd("mock-claude-haiku-5-5", { inputTokens: 10_000, outputTokens: 0 })).toBe(0.001);
  });

  it("sums tokens and cost per academy and month", () => {
    const rows = [
      {
        academyId: "A",
        academyName: "Alpha",
        startedAt: new Date("2026-11-02T10:00:00Z"),
        tokensIn: 100,
        tokensOut: 10,
        costUsd: 0.01,
      },
      {
        academyId: "A",
        academyName: "Alpha",
        startedAt: new Date("2026-11-20T10:00:00Z"),
        tokensIn: 200,
        tokensOut: 20,
        costUsd: 0.02,
      },
      {
        academyId: "B",
        academyName: "Beta",
        startedAt: new Date("2026-11-05T10:00:00Z"),
        tokensIn: 50,
        tokensOut: 5,
        costUsd: 0.005,
      },
      {
        academyId: "A",
        academyName: "Alpha",
        startedAt: new Date("2026-10-31T23:00:00Z"),
        tokensIn: 10,
        tokensOut: 1,
        costUsd: 0.001,
      },
    ];
    expect(aggregateCosts(rows)).toEqual([
      { month: "2026-11", academyId: "A", academyName: "Alpha", calls: 2, tokensIn: 300, tokensOut: 30, costUsd: 0.03 },
      { month: "2026-11", academyId: "B", academyName: "Beta", calls: 1, tokensIn: 50, tokensOut: 5, costUsd: 0.005 },
      { month: "2026-10", academyId: "A", academyName: "Alpha", calls: 1, tokensIn: 10, tokensOut: 1, costUsd: 0.001 },
    ]);
  });
});
