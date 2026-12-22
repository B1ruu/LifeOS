import type { Habit, HabitEntry, Task } from "@/domain/schemas";
import { dateOnlySchema } from "@/domain/schemas";
import { formatDateOnlyInTimezone } from "@/domain/shared/dates";
import { addCalendarDays, getCalendarWeek, isDateScheduled } from "@/domain/habits/habit-schedule";
import type { Transaction } from "@/domain/finance/schemas";
import { addMinorUnits } from "@/domain/finance/money";

export interface AnalyticsInput {
  startDate: string;
  endDate: string;
  timezone: string;
  weekStartsOn: number;
  tasks: readonly Task[];
  habits: readonly Habit[];
  habitEntries: readonly HabitEntry[];
  transactions: readonly Transaction[];
  projectId?: string;
}

export interface AnalyticsSummary {
  range: { startDate: string; endDate: string };
  projectId?: string;
  completedTasks: number;
  openTasks: number;
  completedHabitCheckIns: number;
  scheduledHabitTarget: number;
  habitCompletionRatePercent: number;
  incomeMinor: number;
  expenseMinor: number;
  netCashFlowMinor: number;
}

export function deriveAnalytics(input: AnalyticsInput): AnalyticsSummary {
  dateOnlySchema.parse(input.startDate); dateOnlySchema.parse(input.endDate);
  if (input.startDate > input.endDate) throw new Error("Analytics start date must be on or before end date.");
  const tasks = input.tasks.filter((task) => !task.archivedAt && (input.projectId === undefined || task.projectId === input.projectId));
  const completedTasks = tasks.filter((task) => task.status === "done" && task.completedAt && (() => {
    const date = formatDateOnlyInTimezone(new Date(task.completedAt), input.timezone);
    return date >= input.startDate && date <= input.endDate;
  })()).length;
  const openTasks = tasks.filter((task) => task.status !== "done").length;
  const activeHabits = input.habits.filter((habit) => !habit.archivedAt);
  const completedEntries = input.habitEntries.filter((entry) => entry.completed && entry.date >= input.startDate && entry.date <= input.endDate && activeHabits.some((habit) => habit.id === entry.habitId));
  const completionDates = new Map<string, Set<string>>();
  for (const entry of completedEntries) {
    const dates = completionDates.get(entry.habitId) ?? new Set<string>(); dates.add(entry.date); completionDates.set(entry.habitId, dates);
  }
  let scheduledHabitTarget = 0;
  for (const habit of activeHabits) {
    const createdDate = formatDateOnlyInTimezone(new Date(habit.createdAt), input.timezone);
    const firstDate = createdDate > input.startDate ? createdDate : input.startDate;
    if (firstDate > input.endDate) continue;
    if (habit.schedule.type === "times_per_week") {
      let weekStart = getCalendarWeek(firstDate, input.weekStartsOn).start;
      while (weekStart <= input.endDate) { scheduledHabitTarget += habit.schedule.count; weekStart = addCalendarDays(weekStart, 7); }
    } else {
      for (let date = firstDate; date <= input.endDate; date = addCalendarDays(date, 1)) if (isDateScheduled(habit.schedule, date)) scheduledHabitTarget += 1;
    }
  }
  const completedHabitCheckIns = [...completionDates.values()].reduce((sum, dates) => sum + dates.size, 0);
  const rangeTransactions = input.transactions.filter((transaction) => !transaction.archivedAt && transaction.date >= input.startDate && transaction.date <= input.endDate && (input.projectId === undefined || transaction.projectId === input.projectId));
  const incomeMinor = addMinorUnits(...rangeTransactions.filter((transaction) => transaction.type === "income").map((transaction) => transaction.amountMinor));
  const expenseMinor = addMinorUnits(...rangeTransactions.filter((transaction) => transaction.type === "expense").map((transaction) => transaction.amountMinor));
  return {
    range: { startDate: input.startDate, endDate: input.endDate },
    ...(input.projectId === undefined ? {} : { projectId: input.projectId }),
    completedTasks,
    openTasks,
    completedHabitCheckIns,
    scheduledHabitTarget,
    habitCompletionRatePercent: scheduledHabitTarget === 0 ? 0 : Math.min(100, Math.round((completedHabitCheckIns / scheduledHabitTarget) * 100)),
    incomeMinor,
    expenseMinor,
    netCashFlowMinor: addMinorUnits(incomeMinor, -expenseMinor),
  };
}
