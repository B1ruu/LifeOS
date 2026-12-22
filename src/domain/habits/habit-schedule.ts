import type { HabitSchedule } from "@/domain/schemas";
import { dateOnlySchema, isoWeekdaySchema } from "@/domain/schemas";

export interface CalendarWeek { start: string; end: string }

function dateParts(date: string): [number, number, number] {
  const [year, month, day] = dateOnlySchema.parse(date).split("-").map(Number);
  return [year ?? 0, month ?? 0, day ?? 0];
}

function dateFromParts(year: number, month: number, day: number): string {
  const value = new Date(Date.UTC(year, month - 1, day));
  return `${value.getUTCFullYear().toString().padStart(4, "0")}-${(value.getUTCMonth() + 1).toString().padStart(2, "0")}-${value.getUTCDate().toString().padStart(2, "0")}`;
}

export function addCalendarDays(date: string, amount: number): string {
  const [year, month, day] = dateParts(date);
  const value = new Date(Date.UTC(year, month - 1, day + amount));
  return dateFromParts(value.getUTCFullYear(), value.getUTCMonth() + 1, value.getUTCDate());
}

/** ISO weekday, where Monday is 1 and Sunday is 7. */
export function isoWeekday(date: string): number {
  const [year, month, day] = dateParts(date);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return weekday === 0 ? 7 : weekday;
}

export function getCalendarWeek(date: string, weekStartsOn: number): CalendarWeek {
  const startDay = isoWeekdaySchema.parse(weekStartsOn);
  const offset = (isoWeekday(date) - startDay + 7) % 7;
  const start = addCalendarDays(date, -offset);
  return { start, end: addCalendarDays(start, 6) };
}

export function isDateScheduled(schedule: HabitSchedule, date: string): boolean {
  dateOnlySchema.parse(date);
  switch (schedule.type) {
    case "daily": return true;
    case "weekdays": return schedule.weekdays.includes(isoWeekday(date));
    case "times_per_week": return true;
  }
}
