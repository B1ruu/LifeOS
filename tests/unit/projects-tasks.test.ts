import { describe, expect, it } from "vitest";
import type { Task } from "@/domain/schemas";
import { calculateProjectProgress } from "@/domain/projects/project-progress";
import { completeTask, isTaskOverdue, reopenTask } from "@/domain/tasks/task-state";
import { filterTasks } from "@/domain/tasks/task-filters";

const base: Task = { id: "00000000-0000-4000-8000-000000000001", title: "Task", status: "todo", priority: "medium", dueDate: "2026-12-22", position: 0, tags: [], createdAt: "2026-12-01T00:00:00Z", updatedAt: "2026-12-01T00:00:00Z" };
const tasks: Task[] = [base, { ...base, id: "00000000-0000-4000-8000-000000000002", title: "Done", status: "done", completedAt: "2026-12-20T00:00:00Z", position: 1 }, { ...base, id: "00000000-0000-4000-8000-000000000003", title: "Future", dueDate: "2026-12-25", position: 2 }, { ...base, id: "00000000-0000-4000-8000-000000000004", title: "Archived", archivedAt: "2026-12-20T00:00:00Z", position: 3 }, { ...base, id: "00000000-0000-4000-8000-000000000005", title: "Late", dueDate: "2026-12-21", position: 4 }];

describe("project progress", () => {
  it("returns explicit empty state", () => expect(calculateProjectProgress([])).toEqual({ percent: null, completed: 0, total: 0, label: "No tasks" }));
  it("handles one, partial, complete, and archived tasks", () => {
    expect(calculateProjectProgress([tasks[0]!]).percent).toBe(0);
    expect(calculateProjectProgress(tasks).percent).toBe(25);
    expect(calculateProjectProgress([tasks[1]!, tasks[3]!]).percent).toBe(100);
    expect(calculateProjectProgress([tasks[3]!]).percent).toBeNull();
  });
});

describe("task state and views", () => {
  it("completes and reopens task state", () => {
    const completed = completeTask(base, "2026-12-22T10:00:00Z"); expect(completed.status).toBe("done"); expect(completed.completedAt).toBe("2026-12-22T10:00:00Z");
    const reopened = reopenTask(completed, "in_progress", "2026-12-22T11:00:00Z"); expect(reopened.status).toBe("in_progress"); expect("completedAt" in reopened).toBe(false);
  });
  it("uses timezone-local calendar dates for overdue state", () => {
    const instant = new Date("2026-12-22T23:30:00Z");
    expect(isTaskOverdue(base, "America/Los_Angeles", instant)).toBe(false);
    expect(isTaskOverdue({ ...base, dueDate: "2026-12-21" }, "America/Los_Angeles", instant)).toBe(true);
  });
  it("orders deadlines by date, using task position to break ties", () => {
    const opts = { today: "2026-12-22", timeZone: "UTC" };
    const deadlines = [
      ...tasks,
      { ...base, title: "Tomorrow", dueDate: "2026-12-23", position: 6 },
      { ...base, title: "Earlier", dueDate: "2026-12-18", position: 7 },
      { ...base, title: "Also tomorrow", dueDate: "2026-12-23", position: 5 },
    ];
    expect(filterTasks(deadlines, { ...opts, view: "upcoming" }).map((t) => t.title)).toEqual(["Also tomorrow", "Tomorrow", "Future"]);
    expect(filterTasks(deadlines, { ...opts, view: "overdue" }).map((t) => t.title)).toEqual(["Earlier", "Late"]);
  });
  it("filters task views, priority, and status with stable position", () => {
    const opts = { today: "2026-12-22", timeZone: "UTC" };
    expect(filterTasks(tasks, { ...opts, view: "all" }).map((t) => t.title)).toEqual(["Task", "Done", "Future", "Late"]);
    expect(filterTasks(tasks, { ...opts, view: "today" }).map((t) => t.title)).toEqual(["Task"]);
    expect(filterTasks(tasks, { ...opts, view: "upcoming" }).map((t) => t.title)).toEqual(["Future"]);
    expect(filterTasks(tasks, { ...opts, view: "overdue" }).map((t) => t.title)).toEqual(["Late"]);
    expect(filterTasks(tasks, { ...opts, view: "completed" }).map((t) => t.title)).toEqual(["Done"]);
    expect(filterTasks(tasks, { ...opts, view: "archived" }).map((t) => t.title)).toEqual(["Archived"]);
    expect(filterTasks(tasks, { ...opts, view: "all", priority: "urgent", status: "todo" })).toEqual([]);
  });
});
