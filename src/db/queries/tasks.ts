import type { LifeOSDatabase } from "@/db/database";
import { db } from "@/db/database";
import { taskSchema, type Task } from "@/domain/schemas";
import { nowIsoUtc } from "@/domain/shared/ids";
import { completeTask, reopenTask } from "@/domain/tasks/task-state";

export async function listTasks(database: LifeOSDatabase = db, includeArchived = false): Promise<Task[]> {
  const records = await database.tasks.toArray(); return records.filter((task) => includeArchived || !task.archivedAt).sort((a, b) => a.position - b.position);
}
export async function getTask(id: string, database: LifeOSDatabase = db): Promise<Task | undefined> { return database.tasks.get(id); }
export async function createTask(task: Task, database: LifeOSDatabase = db): Promise<Task> {
  const valid = taskSchema.parse(task); await database.tasks.add(valid); return valid;
}
export async function updateTask(id: string, changes: Partial<Task>, database: LifeOSDatabase = db): Promise<Task> {
  const current = await database.tasks.get(id); if (!current) throw new Error("Task not found");
  const valid = taskSchema.parse({ ...current, ...changes, id, updatedAt: nowIsoUtc() }); await database.tasks.put(valid); return valid;
}
export async function completeTaskById(id: string, database: LifeOSDatabase = db): Promise<Task> {
  const current = await database.tasks.get(id); if (!current) throw new Error("Task not found");
  const valid = taskSchema.parse(completeTask(current, nowIsoUtc())); await database.tasks.put(valid); return valid;
}
export async function reopenTaskById(id: string, status: "todo" | "in_progress" = "todo", database: LifeOSDatabase = db): Promise<Task> {
  const current = await database.tasks.get(id); if (!current) throw new Error("Task not found");
  const valid = taskSchema.parse(reopenTask(current, status, nowIsoUtc())); await database.tasks.put(valid); return valid;
}
export async function archiveTask(id: string, database: LifeOSDatabase = db): Promise<Task> { return updateTask(id, { archivedAt: nowIsoUtc() }, database); }
export async function restoreTask(id: string, database: LifeOSDatabase = db): Promise<Task> {
  const current = await database.tasks.get(id); if (!current) throw new Error("Task not found");
  return updateTask(id, { archivedAt: undefined }, database);
}
export async function deleteTask(id: string, database: LifeOSDatabase = db): Promise<void> { await database.tasks.delete(id); }
