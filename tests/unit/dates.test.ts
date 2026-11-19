import { describe, expect, it } from "vitest";
import {
  addDaysToDateString,
  localDateString,
  monthRange,
  previousWeekRange,
  startOfLocalDay,
  weekRange,
  zonedTimeToUtc,
} from "@/lib/game/dates";

const BOGOTA = "America/Bogota"; // UTC-5, no DST
const MADRID = "Europe/Madrid"; // UTC+1 / UTC+2 with DST

function inRange(date: Date, range: { start: Date; end: Date }) {
  return date >= range.start && date < range.end;
}

describe("zoned time conversion", () => {
  it("converts local midnight in Bogota to 05:00 UTC", () => {
    expect(zonedTimeToUtc(2026, 11, 16, BOGOTA).toISOString()).toBe("2026-11-16T05:00:00.000Z");
  });

  it("handles DST in Madrid", () => {
    expect(zonedTimeToUtc(2026, 7, 1, MADRID).toISOString()).toBe("2026-06-30T22:00:00.000Z"); // UTC+2
    expect(zonedTimeToUtc(2026, 12, 1, MADRID).toISOString()).toBe("2026-11-30T23:00:00.000Z"); // UTC+1
  });

  it("gives the local calendar date", () => {
    // 03:00 UTC on the 17th is still the 16th in Bogota.
    expect(localDateString(new Date("2026-11-17T03:00:00Z"), BOGOTA)).toBe("2026-11-16");
    expect(localDateString(new Date("2026-11-17T03:00:00Z"), MADRID)).toBe("2026-11-17");
  });

  it("adds days across months and years", () => {
    expect(addDaysToDateString("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDaysToDateString("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("finds the start of the local day", () => {
    expect(startOfLocalDay(new Date("2026-11-17T03:00:00Z"), BOGOTA).toISOString()).toBe("2026-11-16T05:00:00.000Z");
  });
});

describe("weekly ranking boundaries (task 9)", () => {
  // Monday 2026-11-16 to Sunday 2026-11-22 in Bogota.
  const sunday2359 = zonedTimeToUtc(2026, 11, 22, BOGOTA, 23, 59);
  const monday0000 = zonedTimeToUtc(2026, 11, 23, BOGOTA, 0, 0);

  it("runs Monday 00:00 to the next Monday 00:00 in the academy's time zone", () => {
    const week = weekRange(new Date("2026-11-19T15:00:00Z"), BOGOTA);
    expect(week.start.toISOString()).toBe("2026-11-16T05:00:00.000Z");
    expect(week.end.toISOString()).toBe("2026-11-23T05:00:00.000Z");
  });

  it("puts Sunday 23:59 in the current week and Monday 00:00 in the next one", () => {
    const week = weekRange(sunday2359, BOGOTA);
    expect(inRange(sunday2359, week)).toBe(true);
    expect(inRange(monday0000, week)).toBe(false);
    expect(inRange(monday0000, weekRange(monday0000, BOGOTA))).toBe(true);
  });

  it("computes the previous week", () => {
    const prev = previousWeekRange(monday0000, BOGOTA);
    expect(prev.start.toISOString()).toBe("2026-11-16T05:00:00.000Z");
    expect(inRange(sunday2359, prev)).toBe(true);
  });

  it("uses each zone's own Monday", () => {
    // Monday 00:30 in Madrid is still Sunday evening in Bogota.
    const instant = zonedTimeToUtc(2026, 11, 23, MADRID, 0, 30);
    expect(inRange(instant, weekRange(instant, MADRID))).toBe(true);
    expect(weekRange(instant, MADRID).start.toISOString()).toBe("2026-11-22T23:00:00.000Z");
    expect(weekRange(instant, BOGOTA).start.toISOString()).toBe("2026-11-16T05:00:00.000Z");
  });
});

describe("monthly ranking boundaries", () => {
  it("runs from the 1st to the 1st of the next month", () => {
    const month = monthRange(new Date("2026-12-15T12:00:00Z"), BOGOTA);
    expect(month.start.toISOString()).toBe("2026-12-01T05:00:00.000Z");
    expect(month.end.toISOString()).toBe("2027-01-01T05:00:00.000Z");
  });

  it("puts the last minute of the month in that month", () => {
    const last = zonedTimeToUtc(2026, 11, 30, BOGOTA, 23, 59);
    expect(inRange(last, monthRange(last, BOGOTA))).toBe(true);
    const first = zonedTimeToUtc(2026, 12, 1, BOGOTA, 0, 0);
    expect(inRange(first, monthRange(last, BOGOTA))).toBe(false);
  });
});
