import { addCalendarDays } from "@/domain/habits/habit-schedule";
import { dateOnlySchema } from "@/domain/schemas";
import type { RecurringTransactionTemplate } from "@/domain/finance/schemas";

export interface CatchUpOptions { maxOccurrences?: number; maxCatchUpDays?: number }

function parts(date: string): [number, number, number] {
  const [year, month, day] = dateOnlySchema.parse(date).split("-").map(Number);
  return [year ?? 0, month ?? 1, day ?? 1];
}

function fromParts(year: number, month: number, day: number): string {
  return `${year.toString().padStart(4, "0")}-${month.toString().padStart(2, "0")}-${day.toString().padStart(2, "0")}`;
}

function occurrenceAt(template: RecurringTransactionTemplate, index: number): string {
  const [year, month, day] = parts(template.startDate); const amount = index * template.interval;
  if (template.frequency === "daily") return addCalendarDays(template.startDate, amount);
  if (template.frequency === "weekly") return addCalendarDays(template.startDate, amount * 7);
  if (template.frequency === "monthly") {
    const monthIndex = year * 12 + month - 1 + amount; const targetYear = Math.floor(monthIndex / 12); const targetMonth = monthIndex % 12 + 1;
    const lastDay = new Date(Date.UTC(targetYear, targetMonth, 0)).getUTCDate();
    return fromParts(targetYear, targetMonth, Math.min(day, lastDay));
  }
  const targetYear = year + amount; const lastDay = new Date(Date.UTC(targetYear, month, 0)).getUTCDate();
  return fromParts(targetYear, month, Math.min(day, lastDay));
}

function estimateIndex(template: RecurringTransactionTemplate, date: string): number {
  const [startYear, startMonth] = parts(template.startDate); const [year, month] = parts(date);
  if (template.frequency === "daily" || template.frequency === "weekly") {
    const days = (Date.parse(`${date}T00:00:00Z`) - Date.parse(`${template.startDate}T00:00:00Z`)) / 86400000;
    return Math.max(0, Math.floor(days / (template.interval * (template.frequency === "weekly" ? 7 : 1))) - 1);
  }
  const units = template.frequency === "monthly" ? (year - startYear) * 12 + month - startMonth : year - startYear;
  return Math.max(0, Math.floor(units / template.interval) - 1);
}

export function calculateDueOccurrences(template: RecurringTransactionTemplate, throughDate: string, options: CatchUpOptions = {}): string[] {
  dateOnlySchema.parse(throughDate);
  if (!template.isActive || throughDate < template.nextOccurrenceDate) return [];
  const maxOccurrences = Math.min(Math.max(options.maxOccurrences ?? 100, 1), 1000);
  const maxCatchUpDays = Math.min(Math.max(options.maxCatchUpDays ?? 366, 1), 3660);
  const oldestDate = addCalendarDays(throughDate, -maxCatchUpDays);
  const firstIndex = estimateIndex(template, oldestDate);
  const result: string[] = [];
  for (let index = firstIndex; result.length < maxOccurrences; index += 1) {
    const occurrenceDate = occurrenceAt(template, index);
    if (occurrenceDate > throughDate) break;
    if (occurrenceDate < oldestDate || occurrenceDate < template.nextOccurrenceDate) continue;
    if (template.endDate && occurrenceDate > template.endDate) break;
    result.push(occurrenceDate);
  }
  return result;
}

export function recurringIdempotencyKey(templateId: string, occurrenceDate: string): string {
  return `${templateId}:${dateOnlySchema.parse(occurrenceDate)}`;
}
