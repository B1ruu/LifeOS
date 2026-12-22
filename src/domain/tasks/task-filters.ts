import type { Priority, Task } from "@/domain/schemas";

export type TaskView = "all" | "today" | "upcoming" | "overdue" | "completed" | "archived";

export interface TaskFilterOptions {
  view: TaskView;
  today: string;
  timeZone: string;
  priority?: Priority;
  status?: Task["status"];
  includeArchived?: boolean;
}

function comparePosition(a: Task, b: Task): number {
  return a.position - b.position || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id);
}

export function sortTasksByPosition(tasks: readonly Task[]): Task[] {
  return [...tasks].sort(comparePosition);
}

export function matchesTaskView(task: Task, view: TaskView, today: string, includeArchived = false): boolean {
  if (view === "archived") return Boolean(task.archivedAt);
  if (!includeArchived && task.archivedAt) return false;
  switch (view) {
    case "all": return true;
    case "today": return task.status !== "done" && task.dueDate === today;
    case "upcoming": return task.status !== "done" && Boolean(task.dueDate && task.dueDate > today);
    case "overdue": return task.status !== "done" && Boolean(task.dueDate && task.dueDate < today);
    case "completed": return task.status === "done";
  }
}

export function filterTasks(tasks: readonly Task[], options: TaskFilterOptions): Task[] {
  const filtered = tasks.filter((task) => {
    if (options.priority && task.priority !== options.priority) return false;
    if (options.status && task.status !== options.status) return false;
    return matchesTaskView(task, options.view, options.today, options.includeArchived);
  });
  if (options.view === "upcoming" || options.view === "overdue") {
    return filtered.sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? "") || comparePosition(a, b));
  }
  return filtered.sort(comparePosition);
}
