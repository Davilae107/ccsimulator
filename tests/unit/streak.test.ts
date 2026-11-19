import { describe, expect, it } from "vitest";
import { localDateString, zonedTimeToUtc } from "@/lib/game/dates";
import { displayedStreak, nextStreak } from "@/lib/game/streak";

describe("daily streak (RF-22)", () => {
  it("starts at 1 on the first day", () => {
    expect(nextStreak({ lastPlayedOn: null, currentStreak: 0, today: "2026-11-19" })).toEqual({
      currentStreak: 1,
      lastPlayedOn: "2026-11-19",
    });
  });

  it("grows on consecutive days", () => {
    expect(nextStreak({ lastPlayedOn: "2026-11-18", currentStreak: 3, today: "2026-11-19" }).currentStreak).toBe(4);
  });

  it("does not grow twice on the same day", () => {
    expect(nextStreak({ lastPlayedOn: "2026-11-19", currentStreak: 4, today: "2026-11-19" }).currentStreak).toBe(4);
  });

  it("resets after a missed day", () => {
    expect(nextStreak({ lastPlayedOn: "2026-11-16", currentStreak: 9, today: "2026-11-19" }).currentStreak).toBe(1);
  });

  it("continues across month and year changes", () => {
    expect(nextStreak({ lastPlayedOn: "2026-12-31", currentStreak: 6, today: "2027-01-01" }).currentStreak).toBe(7);
  });

  it("uses the academy's local date, not UTC", () => {
    // 22:30 in Bogota on the 18th is 03:30 UTC on the 19th.
    const lateEvening = zonedTimeToUtc(2026, 11, 18, "America/Bogota", 22, 30);
    const nextMorning = zonedTimeToUtc(2026, 11, 19, "America/Bogota", 8, 0);
    const day1 = localDateString(lateEvening, "America/Bogota");
    const day2 = localDateString(nextMorning, "America/Bogota");
    expect(day1).toBe("2026-11-18");
    const first = nextStreak({ lastPlayedOn: null, currentStreak: 0, today: day1 });
    expect(nextStreak({ ...first, today: day2 }).currentStreak).toBe(2);

    // In UTC both instants fall on the 19th and the streak would not grow.
    const utc1 = localDateString(lateEvening, "UTC");
    const utc2 = localDateString(nextMorning, "UTC");
    expect(utc1).toBe(utc2);
  });

  it("shows 0 once a day was missed, but keeps it alive until the end of the next day", () => {
    expect(displayedStreak({ lastPlayedOn: "2026-11-18", currentStreak: 5, today: "2026-11-19" })).toBe(5);
    expect(displayedStreak({ lastPlayedOn: "2026-11-17", currentStreak: 5, today: "2026-11-19" })).toBe(0);
    expect(displayedStreak({ lastPlayedOn: null, currentStreak: 0, today: "2026-11-19" })).toBe(0);
  });
});
