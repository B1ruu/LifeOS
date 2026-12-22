import type { LifeOSDatabase } from "@/db/database";
import { db } from "@/db/database";
import type { BackupData, BackupEnvelope } from "@/domain/backup/backup-schema";
import { validateBackup, type BackupPreview } from "@/domain/backup/backup-validation";
import { nowIsoUtc } from "@/domain/shared/ids";

export async function readBackupData(database: LifeOSDatabase = db): Promise<BackupData> {
  return database.transaction(
    "r",
    [database.projects, database.tasks, database.habits, database.habitEntries, database.settings, database.transactions, database.categories, database.budgets, database.savingsGoals, database.recurringTemplates, database.recurringInstances, database.notes, database.bookmarks],
    async () => {
      const [projects, tasks, habits, habitEntries, settings, transactions, categories, budgets, savingsGoals, recurringTemplates, recurringInstances, notes, bookmarks] = await Promise.all([
        database.projects.toArray(), database.tasks.toArray(), database.habits.toArray(), database.habitEntries.toArray(), database.settings.toArray(),
        database.transactions.toArray(), database.categories.toArray(), database.budgets.toArray(), database.savingsGoals.toArray(), database.recurringTemplates.toArray(), database.recurringInstances.toArray(), database.notes.toArray(), database.bookmarks.toArray(),
      ]);
      return { projects, tasks, habits, habitEntries, settings, transactions, categories, budgets, savingsGoals, recurringTemplates, recurringInstances, notes, bookmarks };
    },
  );
}

export async function exportBackup(database: LifeOSDatabase = db): Promise<BackupEnvelope> {
  const data = await readBackupData(database);
  const exportedAt = nowIsoUtc();
  const timestamps = { lastBackupAt: exportedAt, updatedAt: exportedAt };
  const settings = data.settings[0];
  if (settings) data.settings[0] = { ...settings, ...timestamps };
  const validation = validateBackup({ format: "lifeos-backup", version: 1, exportedAt, data });
  if (!validation.valid) throw new Error(`Could not generate a valid backup: ${validation.errors.join("; ")}`);
  if (settings) await database.settings.update(settings.id, timestamps);
  return validation.data;
}

export async function importBackup(
  payload: unknown,
  strategy: "merge" | "replace",
  database: LifeOSDatabase = db,
): Promise<BackupPreview> {
  const existing = await readBackupData(database);
  const validation = validateBackup(payload, existing);
  if (!validation.valid) throw new Error(`Backup validation failed: ${validation.errors.join("; ")}`);
  const { data } = validation.data;
  await database.transaction("rw", [database.projects, database.tasks, database.habits, database.habitEntries, database.settings, database.transactions, database.categories, database.budgets, database.savingsGoals, database.recurringTemplates, database.recurringInstances, database.notes, database.bookmarks], async () => {
    if (strategy === "replace") {
      await database.projects.clear(); await database.tasks.clear(); await database.habits.clear(); await database.habitEntries.clear(); await database.settings.clear();
      await database.transactions.clear(); await database.categories.clear(); await database.budgets.clear(); await database.savingsGoals.clear(); await database.recurringTemplates.clear(); await database.recurringInstances.clear(); await database.notes.clear(); await database.bookmarks.clear();
    }
    if (data.projects.length) await database.projects.bulkPut(data.projects);
    if (data.tasks.length) await database.tasks.bulkPut(data.tasks);
    if (data.habits.length) await database.habits.bulkPut(data.habits);
    if (data.habitEntries.length) await database.habitEntries.bulkPut(data.habitEntries);
    if (data.settings.length) await database.settings.bulkPut(data.settings);
    if (data.transactions.length) await database.transactions.bulkPut(data.transactions);
    if (data.categories.length) await database.categories.bulkPut(data.categories);
    if (data.budgets.length) await database.budgets.bulkPut(data.budgets);
    if (data.savingsGoals.length) await database.savingsGoals.bulkPut(data.savingsGoals);
    if (data.recurringTemplates.length) await database.recurringTemplates.bulkPut(data.recurringTemplates);
    if (data.recurringInstances.length) await database.recurringInstances.bulkPut(data.recurringInstances);
    if (data.notes.length) await database.notes.bulkPut(data.notes);
    if (data.bookmarks.length) await database.bookmarks.bulkPut(data.bookmarks);
  });
  return validation.preview;
}
