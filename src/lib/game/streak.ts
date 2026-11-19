import { addDaysToDateString } from "./dates";

/**
 * Daily streak: consecutive local days with at least one evaluated call (RF-22).
 * Dates are academy-local "YYYY-MM-DD" strings.
 */
export function nextStreak(params: { lastPlayedOn: string | null; currentStreak: number; today: string }): {
  currentStreak: number;
  lastPlayedOn: string;
} {
  const { lastPlayedOn, currentStreak, today } = params;
  if (lastPlayedOn === today) {
    return { currentStreak: Math.max(1, currentStreak), lastPlayedOn: today };
  }
  if (lastPlayedOn && addDaysToDateString(lastPlayedOn, 1) === today) {
    return { currentStreak: currentStreak + 1, lastPlayedOn: today };
  }
  return { currentStreak: 1, lastPlayedOn: today };
}

/** The streak to show today. A streak survives until the end of the day after the last call. */
export function displayedStreak(params: { lastPlayedOn: string | null; currentStreak: number; today: string }): number {
  const { lastPlayedOn, currentStreak, today } = params;
  if (!lastPlayedOn) return 0;
  if (lastPlayedOn === today || addDaysToDateString(lastPlayedOn, 1) === today) return currentStreak;
  return 0;
}
