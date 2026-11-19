// Time zone helpers built on Intl, so no extra date library is needed.
// Academies store an IANA time zone (for example "America/Bogota"); days, weeks
// and months for limits, streaks and rankings are computed in that zone.

export type ZonedParts = {
  year: number;
  month: number; // 1..12
  day: number;
  hour: number;
  minute: number;
  second: number;
  /** ISO weekday: 1 = Monday ... 7 = Sunday */
  weekday: number;
};

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatterCache.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      weekday: "short",
    });
    formatterCache.set(timeZone, formatter);
  }
  return formatter;
}

const WEEKDAYS: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

export function getZonedParts(date: Date, timeZone: string): ZonedParts {
  const parts = formatterFor(timeZone).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? "";
  return {
    year: Number(get("year")),
    month: Number(get("month")),
    day: Number(get("day")),
    hour: Number(get("hour")),
    minute: Number(get("minute")),
    second: Number(get("second")),
    weekday: WEEKDAYS[get("weekday")] ?? 1,
  };
}

/** Offset of the time zone at the given instant, in milliseconds (local - UTC). */
function offsetMs(date: Date, timeZone: string): number {
  const p = getZonedParts(date, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  const truncated = Math.floor(date.getTime() / 1000) * 1000;
  return asUtc - truncated;
}

/** UTC instant of a local wall-clock time in the given zone. */
export function zonedTimeToUtc(year: number, month: number, day: number, timeZone: string, hour = 0, minute = 0): Date {
  const guess = Date.UTC(year, month - 1, day, hour, minute, 0);
  const first = guess - offsetMs(new Date(guess), timeZone);
  // Re-check once in case the first guess crossed a DST change.
  const second = guess - offsetMs(new Date(first), timeZone);
  return new Date(second);
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** Local calendar date "YYYY-MM-DD" of an instant in the given zone. */
export function localDateString(date: Date, timeZone: string): string {
  const p = getZonedParts(date, timeZone);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

export function parseDateString(value: string): { year: number; month: number; day: number } {
  const [year, month, day] = value.split("-").map(Number);
  return { year, month, day };
}

export function addDaysToDateString(value: string, days: number): string {
  const { year, month, day } = parseDateString(value);
  const d = new Date(Date.UTC(year, month - 1, day + days));
  return d.toISOString().slice(0, 10);
}

/** Prisma returns @db.Date columns as midnight UTC. */
export function dateOnlyToString(value: Date | null | undefined): string | null {
  return value ? value.toISOString().slice(0, 10) : null;
}

export function stringToDateOnly(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

export function startOfLocalDay(now: Date, timeZone: string): Date {
  const { year, month, day } = parseDateString(localDateString(now, timeZone));
  return zonedTimeToUtc(year, month, day, timeZone);
}

export function startOfNextLocalDay(now: Date, timeZone: string): Date {
  const next = parseDateString(addDaysToDateString(localDateString(now, timeZone), 1));
  return zonedTimeToUtc(next.year, next.month, next.day, timeZone);
}

export type RankingPeriod = "weekly" | "monthly" | "all";

export type DateRange = { start: Date | null; end: Date | null };

/** Weeks run Monday 00:00 to the next Monday 00:00 in the academy's zone. */
export function weekRange(now: Date, timeZone: string): { start: Date; end: Date } {
  const today = localDateString(now, timeZone);
  const { weekday } = getZonedParts(now, timeZone);
  const monday = addDaysToDateString(today, -(weekday - 1));
  const nextMonday = addDaysToDateString(monday, 7);
  const a = parseDateString(monday);
  const b = parseDateString(nextMonday);
  return {
    start: zonedTimeToUtc(a.year, a.month, a.day, timeZone),
    end: zonedTimeToUtc(b.year, b.month, b.day, timeZone),
  };
}

export function monthRange(now: Date, timeZone: string): { start: Date; end: Date } {
  const { year, month } = getZonedParts(now, timeZone);
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  return {
    start: zonedTimeToUtc(year, month, 1, timeZone),
    end: zonedTimeToUtc(nextYear, nextMonth, 1, timeZone),
  };
}

export function periodRange(period: RankingPeriod, now: Date, timeZone: string): DateRange {
  if (period === "weekly") return weekRange(now, timeZone);
  if (period === "monthly") return monthRange(now, timeZone);
  return { start: null, end: null };
}

export function previousWeekRange(now: Date, timeZone: string): { start: Date; end: Date } {
  const current = weekRange(now, timeZone);
  // Any instant in the previous week works as the reference point.
  return weekRange(new Date(current.start.getTime() - 60 * 60 * 1000), timeZone);
}

export function monthKey(date: Date, timeZone: string): string {
  const { year, month } = getZonedParts(date, timeZone);
  return `${year}-${pad(month)}`;
}
