import type { HabitSchedule } from "@/domain/schemas";
import { formatDateOnlyInTimezone } from "@/domain/shared/dates";
import { addCalendarDays, getCalendarWeek, isDateScheduled } from "@/domain/habits/habit-schedule";

export interface HabitStreakInput {
  schedule: HabitSchedule;
  completedDates: readonly string[];
  createdAt: string;
  timezone: string;
  weekStartsOn: number;
  now?: Date;
}
export interface HabitStreak { currentStreak: number; longestStreak: number }

export function calculateHabitStreaks(input: HabitStreakInput): HabitStreak {
  const today = formatDateOnlyInTimezone(input.now ?? new Date(), input.timezone);
  const createdDate = formatDateOnlyInTimezone(new Date(input.createdAt), input.timezone);
  if (createdDate > today) return { currentStreak: 0, longestStreak: 0 };
  const completed = new Set(input.completedDates.filter((date) => date >= createdDate && date <= today));
  if (input.schedule.type === "times_per_week") return weeklyStreak(input.schedule.count, completed, createdDate, today, input.weekStartsOn);

  let current = 0; let longest = 0; let run = 0;
  for (let date = createdDate; date <= today; date = addCalendarDays(date, 1)) {
    if (!isDateScheduled(input.schedule, date)) continue;
    if (completed.has(date)) { run += 1; longest = Math.max(longest, run); }
    else run = 0;
  }
  let cursor = today;
  if (isDateScheduled(input.schedule, today) && !completed.has(today)) cursor = addCalendarDays(today, -1);
  while (cursor >= createdDate) {
    if (isDateScheduled(input.schedule, cursor)) {
      if (!completed.has(cursor)) break;
      current += 1;
    }
    cursor = addCalendarDays(cursor, -1);
  }
  return { currentStreak: current, longestStreak: longest };
}

function weeklyStreak(target: number, completed: Set<string>, createdDate: string, today: string, weekStartsOn: number): HabitStreak {
  const currentWeek = getCalendarWeek(today, weekStartsOn);
  const completedIn = (start: string, end: string): number => [...completed].filter((date) => date >= start && date <= end).length;
  let current = 0;
  let cursor = addCalendarDays(currentWeek.start, -1);
  while (cursor >= createdDate && completedIn(getCalendarWeek(cursor, weekStartsOn).start, getCalendarWeek(cursor, weekStartsOn).end) >= target) {
    current += 1; cursor = addCalendarDays(getCalendarWeek(cursor, weekStartsOn).start, -1);
  }

  const currentWeekSucceeded = completedIn(currentWeek.start, today) >= target;
  if (currentWeekSucceeded) current += 1;
  let longest = current;
  let weekStart = getCalendarWeek(createdDate, weekStartsOn).start;
  let run = 0;
  while (weekStart <= currentWeek.start) {
    const week = { start: weekStart, end: addCalendarDays(weekStart, 6) };
    const availableStart = week.start < createdDate ? createdDate : week.start;
    const availableEnd = week.end > today ? today : week.end;
    const enoughAvailability = (new Date(`${availableEnd}T00:00:00Z`).getTime() - new Date(`${availableStart}T00:00:00Z`).getTime()) / 86400000 + 1 >= target;
    const isCurrentWeek = week.start === currentWeek.start;
    const succeeded = completedIn(availableStart, availableEnd) >= target;
    if (succeeded) run += 1;
    else if (isCurrentWeek || (!enoughAvailability && week.start < createdDate)) { /* Partial weeks do not break a streak. */ }
    else run = 0;
    longest = Math.max(longest, run);
    weekStart = addCalendarDays(weekStart, 7);
  }
  return { currentStreak: current, longestStreak: longest };
}
