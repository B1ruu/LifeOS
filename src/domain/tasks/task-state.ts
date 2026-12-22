import type { Task } from "@/domain/schemas";
import { formatDateOnlyInTimezone } from "@/domain/shared/dates";

export function completeTask(task: Task, completedAt: string): Task {
  return { ...task, status: "done", completedAt, updatedAt: completedAt };
}

export function reopenTask(task: Task, status: "todo" | "in_progress", updatedAt: string): Task {
  const { completedAt: _completedAt, ...reopened } = task;
  return { ...reopened, status, updatedAt };
}

export function isTaskOverdue(task: Task, timeZone: string, now = new Date()): boolean {
  return Boolean(task.dueDate && task.status !== "done" && !task.archivedAt &&
    task.dueDate < formatDateOnlyInTimezone(now, timeZone));
}
