import type { Task } from "@/domain/schemas";

export interface ProjectProgress {
  percent: number | null;
  completed: number;
  total: number;
  label: string;
}

export function calculateProjectProgress(tasks: readonly Task[]): ProjectProgress {
  const eligible = tasks.filter((task) => !task.archivedAt);
  const completed = eligible.filter((task) => task.status === "done").length;
  return {
    percent: eligible.length === 0 ? null : Math.round((completed / eligible.length) * 100),
    completed,
    total: eligible.length,
    label: eligible.length === 0 ? "No tasks" : `${completed} of ${eligible.length} tasks`,
  };
}
