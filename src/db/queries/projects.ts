import type { LifeOSDatabase } from "@/db/database";
import { db } from "@/db/database";
import { projectSchema, type Project } from "@/domain/schemas";
import { nowIsoUtc } from "@/domain/shared/ids";

export async function listProjects(database: LifeOSDatabase = db, includeArchived = false): Promise<Project[]> {
  const records = await database.projects.toArray();
  return records.filter((project) => includeArchived || !project.archivedAt).sort((a, b) => a.name.localeCompare(b.name));
}
export async function getProject(id: string, database: LifeOSDatabase = db): Promise<Project | undefined> { return database.projects.get(id); }
export async function createProject(project: Project, database: LifeOSDatabase = db): Promise<Project> {
  const valid = projectSchema.parse(project); await database.projects.add(valid); return valid;
}
export async function updateProject(id: string, changes: Partial<Project>, database: LifeOSDatabase = db): Promise<Project> {
  const current = await database.projects.get(id); if (!current) throw new Error("Project not found");
  const valid = projectSchema.parse({ ...current, ...changes, id, updatedAt: nowIsoUtc() });
  await database.projects.put(valid); return valid;
}
export async function archiveProject(id: string, database: LifeOSDatabase = db): Promise<Project> { return updateProject(id, { archivedAt: nowIsoUtc() }, database); }
export async function restoreProject(id: string, database: LifeOSDatabase = db): Promise<Project> {
  const current = await database.projects.get(id); if (!current) throw new Error("Project not found");
  return updateProject(id, { archivedAt: undefined }, database);
}
export async function deleteProject(id: string, database: LifeOSDatabase = db): Promise<void> {
  await database.transaction("rw", [database.projects, database.tasks, database.transactions, database.recurringTemplates, database.notes, database.bookmarks], async () => {
    const updatedAt = nowIsoUtc();
    await database.tasks.where("projectId").equals(id).modify({ projectId: undefined, updatedAt });
    await database.transactions.where("projectId").equals(id).modify({ projectId: undefined, updatedAt });
    await database.recurringTemplates.filter((template) => template.projectId === id).modify({ projectId: undefined, updatedAt });
    await database.notes.where("projectId").equals(id).modify({ projectId: undefined, updatedAt });
    await database.bookmarks.where("projectId").equals(id).modify({ projectId: undefined, updatedAt });
    await database.projects.delete(id);
  });
}
