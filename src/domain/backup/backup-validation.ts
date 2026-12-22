import { backupDataSchema, backupEnvelopeSchema, type BackupData, type BackupDataInput, type BackupEnvelope } from "@/domain/backup/backup-schema";

export interface BackupCounts { projects: number; tasks: number; habits: number; habitEntries: number; settings: number; transactions: number; categories: number; budgets: number; savingsGoals: number; recurringTemplates: number; recurringInstances: number; notes: number; bookmarks: number }
export interface BackupPreview { counts: BackupCounts; conflicts: string[]; warnings: string[] }
export type BackupValidationResult =
  | { valid: true; data: BackupEnvelope; preview: BackupPreview }
  | { valid: false; errors: string[]; preview?: BackupPreview };

function counts(data: BackupData): BackupCounts {
  return { projects: data.projects.length, tasks: data.tasks.length, habits: data.habits.length, habitEntries: data.habitEntries.length, settings: data.settings.length, transactions: data.transactions.length, categories: data.categories.length, budgets: data.budgets.length, savingsGoals: data.savingsGoals.length, recurringTemplates: data.recurringTemplates.length, recurringInstances: data.recurringInstances.length, notes: data.notes.length, bookmarks: data.bookmarks.length };
}

function findDuplicateIds(data: BackupData): string[] {
  const errors: string[] = [];
  const collections: [string, readonly { id: string }[]][] = [
    ["projects", data.projects], ["tasks", data.tasks], ["habits", data.habits], ["habitEntries", data.habitEntries], ["settings", data.settings],
    ["transactions", data.transactions], ["categories", data.categories], ["budgets", data.budgets], ["savingsGoals", data.savingsGoals], ["recurringTemplates", data.recurringTemplates], ["recurringInstances", data.recurringInstances], ["notes", data.notes], ["bookmarks", data.bookmarks],
  ];
  for (const [name, records] of collections) {
    const seen = new Set<string>();
    for (const record of records) {
      if (seen.has(record.id)) errors.push(`Duplicate ${name} ID: ${record.id}`);
      seen.add(record.id);
    }
  }
  return errors;
}

function findReferenceErrors(data: BackupData): string[] {
  const errors: string[] = [];
  const projectIds = new Set(data.projects.map((record) => record.id));
  const habitIds = new Set(data.habits.map((record) => record.id));
  const categoryIds = new Set(data.categories.map((record) => record.id));
  const templateIds = new Set(data.recurringTemplates.map((record) => record.id));
  const instanceIds = new Set(data.recurringInstances.map((record) => record.id));
  for (const task of data.tasks) if (task.projectId && !projectIds.has(task.projectId)) errors.push(`Task ${task.id} references missing project ${task.projectId}`);
  for (const entry of data.habitEntries) if (!habitIds.has(entry.habitId)) errors.push(`Habit entry ${entry.id} references missing habit ${entry.habitId}`);
  for (const transaction of data.transactions) {
    if (transaction.projectId && !projectIds.has(transaction.projectId)) errors.push(`Transaction ${transaction.id} references missing project ${transaction.projectId}`);
    if (transaction.categoryId && !categoryIds.has(transaction.categoryId)) errors.push(`Transaction ${transaction.id} references missing category ${transaction.categoryId}`);
    if (transaction.recurringInstanceId && !instanceIds.has(transaction.recurringInstanceId)) errors.push(`Transaction ${transaction.id} references missing recurring instance ${transaction.recurringInstanceId}`);
  }
  for (const budget of data.budgets) if (budget.categoryId && !categoryIds.has(budget.categoryId)) errors.push(`Budget ${budget.id} references missing category ${budget.categoryId}`);
  for (const template of data.recurringTemplates) {
    if (template.projectId && !projectIds.has(template.projectId)) errors.push(`Recurring template ${template.id} references missing project ${template.projectId}`);
    if (template.categoryId && !categoryIds.has(template.categoryId)) errors.push(`Recurring template ${template.id} references missing category ${template.categoryId}`);
  }
  for (const instance of data.recurringInstances) if (!templateIds.has(instance.templateId)) errors.push(`Recurring instance ${instance.id} references missing template ${instance.templateId}`);
  for (const note of data.notes) if (note.projectId && !projectIds.has(note.projectId)) errors.push(`Vault note ${note.id} references missing project ${note.projectId}`);
  for (const bookmark of data.bookmarks) if (bookmark.projectId && !projectIds.has(bookmark.projectId)) errors.push(`Vault bookmark ${bookmark.id} references missing project ${bookmark.projectId}`);
  const recurringKeys = new Set<string>();
  for (const instance of data.recurringInstances) {
    const key = `${instance.templateId}:${instance.occurrenceDate}`;
    if (recurringKeys.has(key)) errors.push(`Duplicate recurring instance for ${instance.templateId} on ${instance.occurrenceDate}`);
    recurringKeys.add(key);
  }
  const checkIns = new Set<string>();
  for (const entry of data.habitEntries) {
    const key = `${entry.habitId}:${entry.date}`;
    if (checkIns.has(key)) errors.push(`Duplicate habit check-in for ${entry.habitId} on ${entry.date}`);
    checkIns.add(key);
  }
  if (data.settings.length > 1) errors.push("Backup contains more than one workspace settings record");
  return errors;
}

function findConflicts(data: BackupData, existing?: BackupData): string[] {
  if (!existing) return [];
  const conflicts: string[] = [];
  const pairs: [string, readonly { id: string }[], readonly { id: string }[]][] = [
    ["project", data.projects, existing.projects], ["task", data.tasks, existing.tasks], ["habit", data.habits, existing.habits], ["habit entry", data.habitEntries, existing.habitEntries], ["transaction", data.transactions, existing.transactions], ["category", data.categories, existing.categories], ["budget", data.budgets, existing.budgets], ["savings goal", data.savingsGoals, existing.savingsGoals], ["recurring template", data.recurringTemplates, existing.recurringTemplates], ["recurring instance", data.recurringInstances, existing.recurringInstances], ["vault note", data.notes, existing.notes], ["bookmark", data.bookmarks, existing.bookmarks],
  ];
  for (const [label, imported, current] of pairs) {
    const ids = new Set(current.map((record) => record.id));
    for (const record of imported) if (ids.has(record.id)) conflicts.push(`Matching ${label} ID will be overwritten: ${record.id}`);
  }
  if (data.settings.length && existing.settings.length) conflicts.push("Workspace settings will be replaced by the imported settings");
  return conflicts;
}

export function validateBackup(payload: unknown, existing?: BackupDataInput): BackupValidationResult {
  if (typeof payload === "object" && payload !== null && "version" in payload && typeof payload.version === "number" && payload.version > 1) {
    return { valid: false, errors: [`Backup version ${payload.version} is newer than the supported version 1.`] };
  }
  const parsed = backupEnvelopeSchema.safeParse(payload);
  if (!parsed.success) return { valid: false, errors: parsed.error.issues.map((issue) => `${issue.path.join(".") || "backup"}: ${issue.message}`) };
  const errors = [...findDuplicateIds(parsed.data.data), ...findReferenceErrors(parsed.data.data)];
  const normalizedExisting = existing ? backupDataSchema.safeParse(existing) : undefined;
  const preview: BackupPreview = { counts: counts(parsed.data.data), conflicts: normalizedExisting?.success ? findConflicts(parsed.data.data, normalizedExisting.data) : [], warnings: normalizedExisting && !normalizedExisting.success ? ["Existing local records could not be fully validated for ID conflicts."] : [] };
  return errors.length ? { valid: false, errors, preview } : { valid: true, data: parsed.data, preview };
}

export function parseBackupJson(text: string, existing?: BackupDataInput): BackupValidationResult {
  try {
    return validateBackup(JSON.parse(text) as unknown, existing);
  } catch {
    return { valid: false, errors: ["The selected file is not valid JSON. Check the file and try again."] };
  }
}
