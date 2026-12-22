import type { Priority, Task } from "@/domain/schemas";

export type TaskView = "all" | "today" | "upcoming" | "overdue" | "completed";

export interface TaskFilterOptions {
  view: TaskView;
  today: string;
  timeZone: string;
  priority?: Priority;
  status?: Task["status"];
  includeArchived?: boolean;
}

export function sortTasksByPosition(tasks: readonly Task[]): Task[] {
  return [...tasks].sort(
    (a, b) =>
      (a.position ?? 0) - (b.position ?? 0) ||
      (a.createdAt ?? "").localeCompare(b.createdAt ?? "") ||
      (a.id ?? "").localeCompare(b.id ?? ""),
  );
}

export function filterTasks(tasks: readonly Task[], options: TaskFilterOptions): Task[] {
  const filtered = tasks.filter((task) => {
    if (!options.includeArchived && task.archivedAt) return false;
    if (options.priority && task.priority !== options.priority) return false;
    if (options.status && task.status !== options.status) return false;
    switch (options.view) {
      case "all": return true;
      case "today": return task.status !== "done" && task.dueDate === options.today;
      case "upcoming": return task.status !== "done" && Boolean(task.dueDate && task.dueDate > options.today);
      case "overdue": return task.status !== "done" && Boolean(task.dueDate && task.dueDate < options.today);
      case "completed": return task.status === "done";
    }
  });
  return sortTasksByPosition(filtered);
}
