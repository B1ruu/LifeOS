import { describe, expect, it } from "vitest";
import { deriveAnalytics } from "@/domain/analytics/analytics";
import type { Habit, HabitEntry, Task } from "@/domain/schemas";
import type { Transaction } from "@/domain/finance/schemas";
import { createId } from "@/domain/shared/ids";

const now = "2026-12-22T12:00:00.000Z";

describe("explicit-range analytics", () => {
  it("derives task, habit, and finance metrics only inside the requested local date range", () => {
    const projectId = createId(); const habitId = createId();
    const tasks: Task[] = [
      { id: createId(), title: "In range", status: "done", priority: "medium", position: 0, tags: [], completedAt: "2026-12-21T23:30:00Z", createdAt: now, updatedAt: now, projectId },
      { id: createId(), title: "Outside range", status: "done", priority: "medium", position: 1, tags: [], completedAt: "2026-12-22T23:30:00Z", createdAt: now, updatedAt: now, projectId },
      { id: createId(), title: "Open", status: "todo", priority: "low", position: 2, tags: [], createdAt: now, updatedAt: now },
    ];
    const habits: Habit[] = [{ id: habitId, name: "Read", schedule: { type: "daily" }, createdAt: "2026-12-20T00:00:00Z", updatedAt: now }];
    const entries: HabitEntry[] = [
      { id: createId(), habitId, date: "2026-12-21", completed: true, createdAt: now, updatedAt: now },
      { id: createId(), habitId, date: "2026-12-22", completed: false, createdAt: now, updatedAt: now },
    ];
    const transactions: Transaction[] = [
      { id: createId(), type: "income", amountMinor: 10000, date: "2026-12-21", createdAt: now, updatedAt: now, projectId },
      { id: createId(), type: "expense", amountMinor: 2500, date: "2026-12-22", createdAt: now, updatedAt: now },
      { id: createId(), type: "expense", amountMinor: 5000, date: "2026-12-23", createdAt: now, updatedAt: now, projectId },
    ];
    const summary = deriveAnalytics({ startDate: "2026-12-21", endDate: "2026-12-22", timezone: "Asia/Kolkata", weekStartsOn: 1, tasks, habits, habitEntries: entries, transactions, projectId });
    expect(summary).toMatchObject({ completedTasks: 1, openTasks: 0, completedHabitCheckIns: 1, scheduledHabitTarget: 2, habitCompletionRatePercent: 50, incomeMinor: 10000, expenseMinor: 0, netCashFlowMinor: 10000, projectId });
  });
  it("returns an explicit zero range and rejects reversed or invalid ranges", () => {
    const empty = deriveAnalytics({ startDate: "2024-02-29", endDate: "2024-02-29", timezone: "UTC", weekStartsOn: 7, tasks: [], habits: [], habitEntries: [], transactions: [] });
    expect(empty).toMatchObject({ completedTasks: 0, openTasks: 0, scheduledHabitTarget: 0, habitCompletionRatePercent: 0, netCashFlowMinor: 0 });
    expect(() => deriveAnalytics({ startDate: "2026-12-23", endDate: "2026-12-22", timezone: "UTC", weekStartsOn: 1, tasks: [], habits: [], habitEntries: [], transactions: [] })).toThrow();
    expect(() => deriveAnalytics({ startDate: "2026-02-30", endDate: "2026-03-01", timezone: "UTC", weekStartsOn: 1, tasks: [], habits: [], habitEntries: [], transactions: [] })).toThrow();
  });
});
