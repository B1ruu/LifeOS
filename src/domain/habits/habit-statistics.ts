import type { HabitSchedule } from "@/domain/schemas";
import { dateOnlySchema } from "@/domain/schemas";
import { addCalendarDays, getCalendarWeek, isDateScheduled } from "@/domain/habits/habit-schedule";

export interface HabitStatisticsInput {
  schedule: HabitSchedule;
  completedDates: readonly string[];
  createdDate: string;
  today: string;
  weekStartsOn: number;
  recentDays?: number;
  heatmapWeeks?: number;
}
export interface WeeklyCompletion { completed: number; target: number }
export interface HabitStatistics { weekly: WeeklyCompletion; recentRate: number; heatmap: Record<string, boolean> }

export function calculateHabitStatistics(input: HabitStatisticsInput): HabitStatistics {
  dateOnlySchema.parse(input.createdDate); dateOnlySchema.parse(input.today);
  const completed = new Set(input.completedDates);
  const week = getCalendarWeek(input.today, input.weekStartsOn);
  let target = 0;
  if (input.schedule.type === "times_per_week") target = input.schedule.count;
  else for (let date = week.start; date <= week.end; date = addCalendarDays(date, 1)) if (date >= input.createdDate && date <= input.today && isDateScheduled(input.schedule, date)) target += 1;
  const weeklyCompleted = [...completed].filter((date) => date >= week.start && date <= input.today).length;

  const recentDays = input.recentDays ?? 28;
  const recentStart = addCalendarDays(input.today, -(recentDays - 1));
  let opportunities = 0; let recentCompleted = 0;
  for (let date = recentStart > input.createdDate ? recentStart : input.createdDate; date <= input.today; date = addCalendarDays(date, 1)) {
    if (input.schedule.type === "times_per_week") continue;
    if (isDateScheduled(input.schedule, date)) { opportunities += 1; if (completed.has(date)) recentCompleted += 1; }
  }
  if (input.schedule.type === "times_per_week") {
    const weeks = Math.max(1, Math.ceil(recentDays / 7)); opportunities = weeks * input.schedule.count;
    recentCompleted = [...completed].filter((date) => date >= recentStart && date <= input.today).length;
  }

  const heatmap: Record<string, boolean> = {};
  const heatmapStart = addCalendarDays(getCalendarWeek(input.today, input.weekStartsOn).start, -7 * ((input.heatmapWeeks ?? 16) - 1));
  for (let date = heatmapStart; date <= input.today; date = addCalendarDays(date, 1)) heatmap[date] = completed.has(date);
  return { weekly: { completed: weeklyCompleted, target }, recentRate: opportunities === 0 ? 0 : Math.round((recentCompleted / opportunities) * 100), heatmap };
}
