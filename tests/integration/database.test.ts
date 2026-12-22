import "fake-indexeddb/auto";
import { afterEach, describe, expect, it } from "vitest";
import { LifeOSDatabase } from "@/db/database";
import { getOrCreateSettings, updateSettings } from "@/db/queries/settings";
import { createId, nowIsoUtc } from "@/domain/shared/ids";
import { archiveProject, createProject, deleteProject, restoreProject } from "@/db/queries/projects";
import { archiveTask, createTask, restoreTask } from "@/db/queries/tasks";
import { listProjects } from "@/db/queries/projects";
import { listTasks } from "@/db/queries/tasks";
import { archiveHabit, createHabit, listHabits, restoreHabit, setHabitCheckIn, toggleHabitCheckIn } from "@/db/queries/habits";
import { exportBackup, importBackup } from "@/db/backup";
import { createBudget, createFinanceCategory, createRecurringTemplate, createSavingsGoal, createTransaction, deleteFinanceCategory, importTransactionsFromCsv, materializeDueRecurringTransactions } from "@/db/queries/finance";
import { createVaultBookmark, createVaultNote } from "@/db/queries/vault";
import { parseCsvTransactions } from "@/domain/finance/csv-import";
import Dexie from "dexie";

const databasesToClean: LifeOSDatabase[] = [];

function createTestDb(name: string): LifeOSDatabase {
  const database = new LifeOSDatabase(name);
  databasesToClean.push(database);
  return database;
}

afterEach(async () => {
  while (databasesToClean.length > 0) {
    const database = databasesToClean.pop();
    if (database) {
      await database.delete();
    }
  }
});

describe("LifeOSDatabase persistence", () => {
  it("exports, clears, and restores a complete backup with IDs and relationships intact", async () => {
    const testDb = createTestDb(`lifeos-backup-roundtrip-${createId()}`); const now = nowIsoUtc(); const projectId = createId(); const taskId = createId(); const habitId = createId(); const categoryId = createId(); const templateId = createId(); const instanceId = createId(); const txId = createId();
    await getOrCreateSettings(testDb);
    await createProject({ id: projectId, name: "Backup project", status: "active", priority: "medium", createdAt: now, updatedAt: now }, testDb);
    await createTask({ id: taskId, projectId, title: "Linked task", status: "todo", priority: "high", position: 1, tags: [], createdAt: now, updatedAt: now }, testDb);
    await createHabit({ id: habitId, name: "Backup habit", schedule: { type: "daily" }, createdAt: now, updatedAt: now }, testDb);
    await setHabitCheckIn(habitId, "2026-12-22", true, testDb);
    await createFinanceCategory({ id: categoryId, name: "Food", type: "expense", createdAt: now, updatedAt: now }, testDb);
    const template = { id: templateId, type: "expense" as const, amountMinor: 2500, categoryId, projectId, frequency: "monthly" as const, interval: 1, startDate: "2026-12-01", nextOccurrenceDate: "2026-12-01", isActive: true, createdAt: now, updatedAt: now };
    await createRecurringTemplate(template, testDb);
    await testDb.recurringInstances.add({ id: instanceId, templateId, occurrenceDate: "2026-12-01", transactionId: txId, createdAt: now });
    await createTransaction({ id: txId, type: "expense", amountMinor: 2500, categoryId, projectId, date: "2026-12-01", recurringInstanceId: instanceId, createdAt: now, updatedAt: now }, testDb);
    await createBudget({ id: createId(), month: "2026-12", amountMinor: 9000, categoryId, createdAt: now, updatedAt: now }, testDb);
    await createSavingsGoal({ id: createId(), name: "Reserve", targetMinor: 20000, savedMinor: 5000, createdAt: now, updatedAt: now }, testDb);
    await createVaultNote({ id: createId(), projectId, title: "Research", content: "Body", tags: ["work"], pinned: true, createdAt: now, updatedAt: now }, testDb);
    await createVaultBookmark({ id: createId(), projectId, title: "Guide", url: "https://example.com", tags: [], createdAt: now, updatedAt: now }, testDb);
    const backup = await exportBackup(testDb);
    expect((await testDb.settings.get("local"))?.lastBackupAt).toBe(backup.exportedAt);
    expect(backup.data.settings[0]?.lastBackupAt).toBe(backup.exportedAt);
    await testDb.projects.clear(); await testDb.tasks.clear(); await testDb.habits.clear(); await testDb.habitEntries.clear(); await testDb.settings.clear();
    await testDb.transactions.clear(); await testDb.categories.clear(); await testDb.budgets.clear(); await testDb.savingsGoals.clear(); await testDb.recurringTemplates.clear(); await testDb.recurringInstances.clear(); await testDb.notes.clear(); await testDb.bookmarks.clear();
    const unrelatedProjectId = createId();
    await testDb.projects.add({ id: unrelatedProjectId, name: "Keep for merge", status: "active", priority: "low", createdAt: now, updatedAt: now });
    await importBackup(backup, "merge", testDb);
    expect(await testDb.projects.count()).toBe(2);
    expect(await testDb.transactions.count()).toBe(1); expect(await testDb.categories.count()).toBe(1); expect(await testDb.budgets.count()).toBe(1);
    expect(await testDb.savingsGoals.count()).toBe(1); expect(await testDb.recurringTemplates.count()).toBe(1); expect(await testDb.recurringInstances.count()).toBe(1);
    expect(await testDb.notes.count()).toBe(1); expect(await testDb.bookmarks.count()).toBe(1);
    await importBackup(backup, "replace", testDb);
    expect(await testDb.projects.get(unrelatedProjectId)).toBeUndefined();
    expect((await testDb.projects.get(projectId))?.name).toBe("Backup project"); expect((await testDb.tasks.get(taskId))?.projectId).toBe(projectId);
    expect((await testDb.habits.get(habitId))?.name).toBe("Backup habit"); expect((await testDb.habitEntries.where("habitId").equals(habitId).first())?.date).toBe("2026-12-22");
    expect((await testDb.transactions.get(txId))?.projectId).toBe(projectId); expect(await testDb.categories.get(categoryId)).toBeDefined(); expect((await testDb.recurringInstances.get(instanceId))?.templateId).toBe(templateId);
    expect(await testDb.budgets.count()).toBe(1); expect(await testDb.savingsGoals.count()).toBe(1); expect((await testDb.notes.toArray())[0]?.projectId).toBe(projectId); expect((await testDb.bookmarks.toArray())[0]?.projectId).toBe(projectId);
  });

  it("imports a v0.5 backup and defaults v1.0 tables to empty", async () => {
    const testDb = createTestDb(`lifeos-backup-v05-${createId()}`); const now = nowIsoUtc(); const projectId = createId();
    const legacy = { format: "lifeos-backup", version: 1, exportedAt: now, data: { projects: [{ id: projectId, name: "Old project", status: "active", priority: "medium", createdAt: now, updatedAt: now }], tasks: [], habits: [], habitEntries: [], settings: [] } };
    await importBackup(legacy, "replace", testDb);
    expect((await testDb.projects.get(projectId))?.name).toBe("Old project"); expect(await testDb.transactions.count()).toBe(0); expect(await testDb.notes.count()).toBe(0);
  });

  it("upgrades a v1 database to v2 without changing existing project/task data", async () => {
    const name = `lifeos-v1-migration-${createId()}`; const now = nowIsoUtc(); const projectId = createId(); const taskId = createId();
    const legacy = new Dexie(name);
    legacy.version(1).stores({ projects: "id, status, archivedAt, dueDate", tasks: "id, projectId, status, dueDate, archivedAt, position", habits: "id, archivedAt", habitEntries: "id, habitId, date, &[habitId+date]", settings: "id" });
    await legacy.open();
    await legacy.table<{ id: string; name: string; status: "active"; priority: "medium"; createdAt: string; updatedAt: string }, string>("projects").add({ id: projectId, name: "Legacy project", status: "active", priority: "medium", createdAt: now, updatedAt: now });
    await legacy.table<{ id: string; projectId: string; title: string; status: "todo"; priority: "medium"; position: number; tags: string[]; createdAt: string; updatedAt: string }, string>("tasks").add({ id: taskId, projectId, title: "Legacy task", status: "todo", priority: "medium", position: 0, tags: [], createdAt: now, updatedAt: now });
    legacy.close();
    const upgraded = createTestDb(name);
    expect((await upgraded.projects.get(projectId))?.name).toBe("Legacy project"); expect((await upgraded.tasks.get(taskId))?.projectId).toBe(projectId);
    expect(await upgraded.transactions.count()).toBe(0); expect(await upgraded.notes.count()).toBe(0);
  });

  it("distinguishes merge from replace and rolls back a failed write", async () => {
    const testDb = createTestDb(`lifeos-backup-strategy-${createId()}`); const now = nowIsoUtc(); const existingId = createId();
    await testDb.projects.add({ id: existingId, name: "Keep me", status: "active", priority: "low", createdAt: now, updatedAt: now });
    const incomingId = createId();
    const source = createTestDb(`lifeos-backup-source-${createId()}`);
    await source.projects.add({ id: incomingId, name: "Imported", status: "planned", priority: "medium", createdAt: now, updatedAt: now });
    const backup = await exportBackup(source);
    await importBackup(backup, "merge", testDb); expect(await testDb.projects.count()).toBe(2);
    await importBackup(backup, "replace", testDb); expect(await testDb.projects.count()).toBe(1); expect(await testDb.projects.get(existingId)).toBeUndefined();
    await testDb.projects.clear(); await testDb.projects.add({ id: existingId, name: "Keep after failure", status: "active", priority: "low", createdAt: now, updatedAt: now });
    const retainedCategoryId = createId(); const retainedTransactionId = createId();
    await createFinanceCategory({ id: retainedCategoryId, name: "Keep category", type: "expense", createdAt: now, updatedAt: now }, testDb);
    await createTransaction({ id: retainedTransactionId, type: "expense", categoryId: retainedCategoryId, amountMinor: 400, date: "2026-12-20", createdAt: now, updatedAt: now }, testDb);
    testDb.projects.hook("creating", () => { throw new Error("Forced write failure"); });
    await expect(importBackup(backup, "replace", testDb)).rejects.toThrow();
    expect((await testDb.projects.get(existingId))?.name).toBe("Keep after failure"); expect(await testDb.projects.get(incomingId)).toBeUndefined();
    expect((await testDb.categories.get(retainedCategoryId))?.name).toBe("Keep category"); expect((await testDb.transactions.get(retainedTransactionId))?.categoryId).toBe(retainedCategoryId);
  });

  it("validates and persists project/task CRUD, preserves tasks on archive, and unlinks atomically on delete", async () => {
    const testDb = createTestDb(`lifeos-domain-${createId()}`); const now = nowIsoUtc(); const projectId = createId(); const taskId = createId();
    const project = await createProject({ id: projectId, name: "Domain test", status: "active", priority: "high", createdAt: now, updatedAt: now }, testDb);
    await createTask({ id: taskId, projectId, title: "Linked task", status: "todo", priority: "medium", position: 0, tags: [], createdAt: now, updatedAt: now }, testDb);
    await archiveProject(project.id, testDb); expect((await testDb.tasks.get(taskId))?.projectId).toBe(projectId);
    await restoreProject(project.id, testDb); expect((await testDb.projects.get(projectId))?.archivedAt).toBeUndefined(); expect((await listProjects(testDb)).map((item) => item.id)).toContain(projectId);
    await archiveTask(taskId, testDb); expect((await testDb.tasks.get(taskId))?.archivedAt).toBeDefined(); await restoreTask(taskId, testDb);
    expect((await testDb.tasks.get(taskId))?.archivedAt).toBeUndefined(); expect((await listTasks(testDb)).map((item) => item.id)).toContain(taskId);
    await deleteProject(projectId, testDb); expect(await testDb.projects.get(projectId)).toBeUndefined(); expect((await testDb.tasks.get(taskId))?.projectId).toBeUndefined();
    await expect(createProject({ ...project, name: "   " }, testDb)).rejects.toThrow();
  });

  it("unlinks every project relationship without deleting linked Finance and Vault records", async () => {
    const testDb = createTestDb(`lifeos-project-links-${createId()}`); const now = nowIsoUtc(); const projectId = createId(); const templateId = createId();
    await createProject({ id: projectId, name: "Linked project", status: "active", priority: "medium", createdAt: now, updatedAt: now }, testDb);
    const task = await createTask({ id: createId(), projectId, title: "Task link", status: "todo", priority: "low", position: 0, tags: [], createdAt: now, updatedAt: now }, testDb);
    const transaction = await createTransaction({ id: createId(), projectId, type: "expense", amountMinor: 100, date: "2026-12-22", createdAt: now, updatedAt: now }, testDb);
    await createRecurringTemplate({ id: templateId, projectId, type: "expense", amountMinor: 100, frequency: "monthly", interval: 1, startDate: "2026-12-01", nextOccurrenceDate: "2026-12-01", isActive: true, createdAt: now, updatedAt: now }, testDb);
    const note = await createVaultNote({ id: createId(), projectId, title: "Linked note", content: "", tags: [], pinned: false, createdAt: now, updatedAt: now }, testDb);
    const bookmark = await createVaultBookmark({ id: createId(), projectId, title: "Linked bookmark", url: "https://example.com", tags: [], createdAt: now, updatedAt: now }, testDb);
    await deleteProject(projectId, testDb);
    expect((await testDb.tasks.get(task.id))?.projectId).toBeUndefined(); expect((await testDb.transactions.get(transaction.id))?.projectId).toBeUndefined();
    expect((await testDb.recurringTemplates.get(templateId))?.projectId).toBeUndefined(); expect((await testDb.notes.get(note.id))?.projectId).toBeUndefined(); expect((await testDb.bookmarks.get(bookmark.id))?.projectId).toBeUndefined();
    expect(await testDb.tasks.get(task.id)).toBeDefined(); expect(await testDb.transactions.get(transaction.id)).toBeDefined(); expect(await testDb.recurringTemplates.get(templateId)).toBeDefined(); expect(await testDb.notes.get(note.id)).toBeDefined(); expect(await testDb.bookmarks.get(bookmark.id)).toBeDefined();
  });

  it("materializes due recurring transactions idempotently", async () => {
    const testDb = createTestDb(`lifeos-recurring-${createId()}`); const now = nowIsoUtc();
    await createRecurringTemplate({ id: createId(), type: "expense", amountMinor: 1200, frequency: "daily", interval: 1, startDate: "2026-12-20", nextOccurrenceDate: "2026-12-20", isActive: true, createdAt: now, updatedAt: now }, testDb);
    expect(await materializeDueRecurringTransactions("2026-12-22", testDb)).toEqual({ createdTransactions: 3, createdInstances: 3 });
    expect(await materializeDueRecurringTransactions("2026-12-22", testDb)).toEqual({ createdTransactions: 0, createdInstances: 0 });
    expect(await testDb.transactions.count()).toBe(3); expect(await testDb.recurringInstances.count()).toBe(3);
    expect((await testDb.recurringTemplates.toArray())[0]?.nextOccurrenceDate).toBe("2026-12-23");
  });

  it("imports validated CSV transactions atomically and resolves mapped categories", async () => {
    const testDb = createTestDb(`lifeos-csv-persistence-${createId()}`); const now = nowIsoUtc(); const categoryId = createId();
    await createFinanceCategory({ id: categoryId, name: "Food", type: "expense", createdAt: now, updatedAt: now }, testDb);
    const parsed = parseCsvTransactions("date,amount,type,description,category\n2026-12-22,12.34,expense,Lunch,Food", { date: "date", amount: "amount", type: "type", description: "description", category: "category" }, "USD");
    const imported = await importTransactionsFromCsv(parsed.rows, testDb);
    expect(imported).toHaveLength(1); expect(imported[0]).toMatchObject({ amountMinor: 1234, categoryId, type: "expense" });
    const invalid = parseCsvTransactions("date,amount,type\n2026-12-22,12.34,unknown", { date: "date", amount: "amount", type: "type" }, "USD");
    await expect(importTransactionsFromCsv(invalid.rows, testDb)).rejects.toThrow("CSV row"); expect(await testDb.transactions.count()).toBe(1);
    const unknownCategory = parseCsvTransactions("date,amount,type,category\n2026-12-22,1.00,expense,Missing", { date: "date", amount: "amount", type: "type", category: "category" }, "USD");
    await expect(importTransactionsFromCsv(unknownCategory.rows, testDb)).rejects.toThrow("does not match an existing category"); expect(await testDb.transactions.count()).toBe(1);
  });

  it("keeps recurring payments and backups usable after deleting their category", async () => {
    const testDb = createTestDb(`lifeos-category-recurring-${createId()}`);
    const now = nowIsoUtc();
    const categoryId = createId();
    await createFinanceCategory({ id: categoryId, name: "Rent", type: "expense", createdAt: now, updatedAt: now }, testDb);
    const template = await createRecurringTemplate({
      id: createId(), type: "expense", amountMinor: 1200, categoryId, frequency: "monthly",
      interval: 1, startDate: "2026-12-01", nextOccurrenceDate: "2026-12-01",
      isActive: true, createdAt: now, updatedAt: now,
    }, testDb);
    await createRecurringTemplate({ ...template, id: createId(), archivedAt: now }, testDb);
    await deleteFinanceCategory(categoryId, testDb);
    await materializeDueRecurringTransactions("2026-12-01", testDb);

    const { data } = await exportBackup(testDb);
    expect(data.recurringTemplates).toHaveLength(2);
    expect(data.recurringTemplates.every((item) => !item.categoryId)).toBe(true);
    expect(data.transactions).toHaveLength(1);
    expect(data.transactions[0]?.amountMinor).toBe(1200);
    expect(data.transactions[0]?.categoryId).toBeUndefined();
  });

  it("clears finance category references without deleting transactions or budgets", async () => {
    const testDb = createTestDb(`lifeos-category-delete-${createId()}`); const now = nowIsoUtc(); const categoryId = createId(); const transactionId = createId(); const budgetId = createId();
    await createFinanceCategory({ id: categoryId, name: "Remove me", type: "expense", createdAt: now, updatedAt: now }, testDb);
    await createTransaction({ id: transactionId, type: "expense", amountMinor: 750, categoryId, date: "2026-12-22", createdAt: now, updatedAt: now }, testDb);
    await createBudget({ id: budgetId, month: "2026-12", amountMinor: 2500, categoryId, createdAt: now, updatedAt: now }, testDb);
    await deleteFinanceCategory(categoryId, testDb);
    expect(await testDb.categories.get(categoryId)).toBeUndefined();
    expect(await testDb.transactions.get(transactionId)).toMatchObject({ id: transactionId, amountMinor: 750 });
    expect((await testDb.transactions.get(transactionId))?.categoryId).toBeUndefined();
    expect(await testDb.budgets.get(budgetId)).toMatchObject({ id: budgetId, amountMinor: 2500 });
    expect((await testDb.budgets.get(budgetId))?.categoryId).toBeUndefined();
    expect(await testDb.transactions.count()).toBe(1); expect(await testDb.budgets.count()).toBe(1);
  });

  it("persists habits, restores archives, and updates a unique dated check-in", async () => {
    const testDb = createTestDb(`lifeos-habits-${createId()}`); const now = nowIsoUtc(); const habitId = createId();
    await createHabit({ id: habitId, name: "Read", schedule: { type: "daily" }, createdAt: now, updatedAt: now }, testDb);
    const first = await setHabitCheckIn(habitId, "2026-12-22", true, testDb);
    const updated = await setHabitCheckIn(habitId, "2026-12-22", false, testDb);
    expect(updated.id).toBe(first.id); expect(await testDb.habitEntries.where("habitId").equals(habitId).count()).toBe(1);
    expect((await toggleHabitCheckIn(habitId, "2026-12-22", testDb)).completed).toBe(true);
    await archiveHabit(habitId, testDb); expect(await testDb.habitEntries.where("habitId").equals(habitId).count()).toBe(1);
    await restoreHabit(habitId, testDb); expect((await testDb.habits.get(habitId))?.archivedAt).toBeUndefined(); expect((await listHabits(testDb)).map((item) => item.id)).toContain(habitId);
    await expect(setHabitCheckIn(createId(), "2026-12-22", true, testDb)).rejects.toThrow("Habit not found");
  });

  it("persists settings and project records across database reopen", async () => {
    const dbName = `lifeos-test-${createId()}`;
    const db1 = createTestDb(dbName);

    const defaults = await getOrCreateSettings(db1);
    expect(defaults.id).toBe("local");

    await updateSettings({ currency: "INR", weekStartsOn: 7 }, db1);

    const now = nowIsoUtc();
    const projectId = createId();
    await db1.projects.add({
      id: projectId,
      name: "Persistence Verification",
      status: "active",
      priority: "high",
      createdAt: now,
      updatedAt: now,
    });

    db1.close();

    const db2 = createTestDb(dbName);
    const reloadedSettings = await db2.settings.get("local");
    const reloadedProject = await db2.projects.get(projectId);

    expect(reloadedSettings?.currency).toBe("INR");
    expect(reloadedSettings?.weekStartsOn).toBe(7);
    expect(reloadedProject?.name).toBe("Persistence Verification");
  });

  it("enforces compound uniqueness on habitId + date in habitEntries", async () => {
    const dbName = `lifeos-unique-${createId()}`;
    const testDb = createTestDb(dbName);

    const now = nowIsoUtc();
    const habitId = createId();

    await testDb.habits.add({
      id: habitId,
      name: "Morning Walk",
      schedule: { type: "daily" },
      createdAt: now,
      updatedAt: now,
    });

    await testDb.habitEntries.add({
      id: createId(),
      habitId,
      date: "2026-12-22",
      completed: true,
      createdAt: now,
      updatedAt: now,
    });

    await expect(
      testDb.habitEntries.add({
        id: createId(),
        habitId,
        date: "2026-12-22",
        completed: true,
        createdAt: now,
        updatedAt: now,
      }),
    ).rejects.toThrow();
  });
});
