import type { LifeOSDatabase } from "@/db/database";
import { db } from "@/db/database";
import {
  budgetSchema,
  financeCategorySchema,
  recurringTransactionTemplateSchema,
  savingsGoalSchema,
  transactionSchema,
  type Budget,
  type FinanceCategory,
  type RecurringTransactionInstance,
  type RecurringTransactionTemplate,
  type SavingsGoal,
  type Transaction,
} from "@/domain/finance/schemas";
import { calculateDueOccurrences } from "@/domain/finance/recurring-transactions";
import type { CsvImportRow } from "@/domain/finance/csv-import";
import { createId, nowIsoUtc } from "@/domain/shared/ids";
import { addCalendarDays } from "@/domain/habits/habit-schedule";

function visible<T extends { archivedAt?: string }>(records: T[], includeArchived: boolean): T[] {
  return records.filter((record) => includeArchived || !record.archivedAt);
}

export async function listTransactions(database: LifeOSDatabase = db, includeArchived = false): Promise<Transaction[]> { return visible(await database.transactions.toArray(), includeArchived).sort((a, b) => b.date.localeCompare(a.date)); }
export async function getTransaction(id: string, database: LifeOSDatabase = db): Promise<Transaction | undefined> { return database.transactions.get(id); }
export async function createTransaction(value: Transaction, database: LifeOSDatabase = db): Promise<Transaction> { const record = transactionSchema.parse(value); await database.transactions.add(record); return record; }
export async function updateTransaction(id: string, changes: Partial<Transaction>, database: LifeOSDatabase = db): Promise<Transaction> {
  const current = await database.transactions.get(id); if (!current) throw new Error("Transaction not found");
  const record = transactionSchema.parse({ ...current, ...changes, id, updatedAt: nowIsoUtc() }); await database.transactions.put(record); return record;
}
export async function archiveTransaction(id: string, database: LifeOSDatabase = db): Promise<Transaction> { return updateTransaction(id, { archivedAt: nowIsoUtc() }, database); }
export async function restoreTransaction(id: string, database: LifeOSDatabase = db): Promise<Transaction> { return updateTransaction(id, { archivedAt: undefined }, database); }
export async function deleteTransaction(id: string, database: LifeOSDatabase = db): Promise<void> { await database.transactions.delete(id); }

export async function listFinanceCategories(database: LifeOSDatabase = db, includeArchived = false): Promise<FinanceCategory[]> { return visible(await database.categories.toArray(), includeArchived).sort((a, b) => a.name.localeCompare(b.name)); }
export async function getFinanceCategory(id: string, database: LifeOSDatabase = db): Promise<FinanceCategory | undefined> { return database.categories.get(id); }
export async function createFinanceCategory(value: FinanceCategory, database: LifeOSDatabase = db): Promise<FinanceCategory> { const record = financeCategorySchema.parse(value); await database.categories.add(record); return record; }
export async function updateFinanceCategory(id: string, changes: Partial<FinanceCategory>, database: LifeOSDatabase = db): Promise<FinanceCategory> {
  const current = await database.categories.get(id); if (!current) throw new Error("Finance category not found");
  const record = financeCategorySchema.parse({ ...current, ...changes, id, updatedAt: nowIsoUtc() }); await database.categories.put(record); return record;
}
export async function archiveFinanceCategory(id: string, database: LifeOSDatabase = db): Promise<FinanceCategory> { return updateFinanceCategory(id, { archivedAt: nowIsoUtc() }, database); }
export async function restoreFinanceCategory(id: string, database: LifeOSDatabase = db): Promise<FinanceCategory> { return updateFinanceCategory(id, { archivedAt: undefined }, database); }
export async function deleteFinanceCategory(id: string, database: LifeOSDatabase = db): Promise<void> {
  await database.transaction("rw", [database.categories, database.transactions, database.budgets, database.recurringTemplates], async () => {
    const unlink = { categoryId: undefined, updatedAt: nowIsoUtc() };
    await database.transactions.where("categoryId").equals(id).modify(unlink);
    await database.budgets.where("categoryId").equals(id).modify(unlink);
    await database.recurringTemplates.filter((template) => template.categoryId === id).modify(unlink);
    await database.categories.delete(id);
  });
}

export async function listBudgets(database: LifeOSDatabase = db, includeArchived = false): Promise<Budget[]> { return visible(await database.budgets.toArray(), includeArchived).sort((a, b) => b.month.localeCompare(a.month)); }
export async function getBudget(id: string, database: LifeOSDatabase = db): Promise<Budget | undefined> { return database.budgets.get(id); }
export async function createBudget(value: Budget, database: LifeOSDatabase = db): Promise<Budget> { const record = budgetSchema.parse(value); await database.budgets.add(record); return record; }
export async function updateBudget(id: string, changes: Partial<Budget>, database: LifeOSDatabase = db): Promise<Budget> {
  const current = await database.budgets.get(id); if (!current) throw new Error("Budget not found");
  const record = budgetSchema.parse({ ...current, ...changes, id, updatedAt: nowIsoUtc() }); await database.budgets.put(record); return record;
}
export async function archiveBudget(id: string, database: LifeOSDatabase = db): Promise<Budget> { return updateBudget(id, { archivedAt: nowIsoUtc() }, database); }
export async function restoreBudget(id: string, database: LifeOSDatabase = db): Promise<Budget> { return updateBudget(id, { archivedAt: undefined }, database); }
export async function deleteBudget(id: string, database: LifeOSDatabase = db): Promise<void> { await database.budgets.delete(id); }

export async function listSavingsGoals(database: LifeOSDatabase = db, includeArchived = false): Promise<SavingsGoal[]> { return visible(await database.savingsGoals.toArray(), includeArchived).sort((a, b) => a.name.localeCompare(b.name)); }
export async function getSavingsGoal(id: string, database: LifeOSDatabase = db): Promise<SavingsGoal | undefined> { return database.savingsGoals.get(id); }
export async function createSavingsGoal(value: SavingsGoal, database: LifeOSDatabase = db): Promise<SavingsGoal> { const record = savingsGoalSchema.parse(value); await database.savingsGoals.add(record); return record; }
export async function updateSavingsGoal(id: string, changes: Partial<SavingsGoal>, database: LifeOSDatabase = db): Promise<SavingsGoal> {
  const current = await database.savingsGoals.get(id); if (!current) throw new Error("Savings goal not found");
  const record = savingsGoalSchema.parse({ ...current, ...changes, id, updatedAt: nowIsoUtc() }); await database.savingsGoals.put(record); return record;
}
export async function archiveSavingsGoal(id: string, database: LifeOSDatabase = db): Promise<SavingsGoal> { return updateSavingsGoal(id, { archivedAt: nowIsoUtc() }, database); }
export async function restoreSavingsGoal(id: string, database: LifeOSDatabase = db): Promise<SavingsGoal> { return updateSavingsGoal(id, { archivedAt: undefined }, database); }
export async function deleteSavingsGoal(id: string, database: LifeOSDatabase = db): Promise<void> { await database.savingsGoals.delete(id); }

export async function listRecurringTemplates(database: LifeOSDatabase = db, includeArchived = false): Promise<RecurringTransactionTemplate[]> { return visible(await database.recurringTemplates.toArray(), includeArchived); }
export async function createRecurringTemplate(value: RecurringTransactionTemplate, database: LifeOSDatabase = db): Promise<RecurringTransactionTemplate> { const record = recurringTransactionTemplateSchema.parse(value); await database.recurringTemplates.add(record); return record; }
export async function updateRecurringTemplate(id: string, changes: Partial<RecurringTransactionTemplate>, database: LifeOSDatabase = db): Promise<RecurringTransactionTemplate> {
  const current = await database.recurringTemplates.get(id); if (!current) throw new Error("Recurring template not found");
  const record = recurringTransactionTemplateSchema.parse({ ...current, ...changes, id, updatedAt: nowIsoUtc() }); await database.recurringTemplates.put(record); return record;
}
export async function archiveRecurringTemplate(id: string, database: LifeOSDatabase = db): Promise<RecurringTransactionTemplate> { return updateRecurringTemplate(id, { archivedAt: nowIsoUtc() }, database); }
export async function restoreRecurringTemplate(id: string, database: LifeOSDatabase = db): Promise<RecurringTransactionTemplate> { return updateRecurringTemplate(id, { archivedAt: undefined }, database); }
export async function getRecurringTemplate(id: string, database: LifeOSDatabase = db): Promise<RecurringTransactionTemplate | undefined> { return database.recurringTemplates.get(id); }
export async function deleteRecurringTemplate(id: string, database: LifeOSDatabase = db): Promise<void> {
  await database.transaction("rw", database.recurringTemplates, database.recurringInstances, database.transactions, async () => {
    const instances = await database.recurringInstances.where("templateId").equals(id).toArray(); const instanceIds = new Set(instances.map((instance) => instance.id));
    if (instanceIds.size) await database.transactions.toCollection().modify((transaction) => { if (transaction.recurringInstanceId && instanceIds.has(transaction.recurringInstanceId)) transaction.recurringInstanceId = undefined; });
    await database.recurringInstances.where("templateId").equals(id).delete(); await database.recurringTemplates.delete(id);
  });
}

export interface MaterializeResult { createdTransactions: number; createdInstances: number }

function nextOccurrenceAfter(template: RecurringTransactionTemplate, lastOccurrence: string): string {
  if (template.frequency === "daily") return addCalendarDays(lastOccurrence, template.interval);
  if (template.frequency === "weekly") return addCalendarDays(lastOccurrence, template.interval * 7);
  const [startYear, startMonth, startDay] = template.startDate.split("-").map(Number);
  const [lastYear, lastMonth] = lastOccurrence.split("-").map(Number);
  const anchorYear = startYear ?? 0; const anchorMonth = startMonth ?? 1; const anchorDay = startDay ?? 1;
  if (template.frequency === "monthly") {
    const elapsedMonths = (lastYear ?? anchorYear) * 12 + (lastMonth ?? anchorMonth) - (anchorYear * 12 + anchorMonth);
    const nextIndex = Math.floor(elapsedMonths / template.interval) + 1; const index = anchorYear * 12 + anchorMonth - 1 + nextIndex * template.interval;
    const year = Math.floor(index / 12); const month = index % 12 + 1; const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    return `${year.toString().padStart(4, "0")}-${month.toString().padStart(2, "0")}-${Math.min(anchorDay, lastDay).toString().padStart(2, "0")}`;
  }
  const elapsedYears = (lastYear ?? anchorYear) - anchorYear; const year = anchorYear + (Math.floor(elapsedYears / template.interval) + 1) * template.interval;
  const lastDay = new Date(Date.UTC(year, anchorMonth, 0)).getUTCDate();
  return `${year.toString().padStart(4, "0")}-${anchorMonth.toString().padStart(2, "0")}-${Math.min(anchorDay, lastDay).toString().padStart(2, "0")}`;
}

export async function materializeDueRecurringTransactions(today: string, database: LifeOSDatabase = db): Promise<MaterializeResult> {
  const validToday = transactionSchema.shape.date.parse(today);
  return database.transaction("rw", database.recurringTemplates, database.recurringInstances, database.transactions, async () => {
    const templates = (await database.recurringTemplates.toArray()).filter((template) => template.isActive && !template.archivedAt);
    let createdTransactions = 0; let createdInstances = 0;
    for (const rawTemplate of templates) {
      const template = recurringTransactionTemplateSchema.parse(rawTemplate);
      const occurrences = calculateDueOccurrences(template, validToday, { maxCatchUpDays: 366, maxOccurrences: 1000 });
      for (const occurrenceDate of occurrences) {
        const existing = await database.recurringInstances.where("[templateId+occurrenceDate]").equals([template.id, occurrenceDate]).first();
        if (existing) continue;
        const now = nowIsoUtc(); const instanceId = createId(); const transactionId = createId();
        const instance: RecurringTransactionInstance = { id: instanceId, templateId: template.id, occurrenceDate, transactionId, createdAt: now };
        const transaction: Transaction = {
          id: transactionId, type: template.type, amountMinor: template.amountMinor,
          ...(template.categoryId ? { categoryId: template.categoryId } : {}), ...(template.projectId ? { projectId: template.projectId } : {}),
          ...(template.description ? { description: template.description } : {}), date: occurrenceDate, recurringInstanceId: instanceId, createdAt: now, updatedAt: now,
        };
        await database.recurringInstances.add(instance); await database.transactions.add(transactionSchema.parse(transaction));
        createdInstances += 1; createdTransactions += 1;
      }
      const lastOccurrence = occurrences[occurrences.length - 1];
      if (lastOccurrence) await database.recurringTemplates.put(recurringTransactionTemplateSchema.parse({ ...template, nextOccurrenceDate: nextOccurrenceAfter(template, lastOccurrence), updatedAt: nowIsoUtc() }));
    }
    return { createdTransactions, createdInstances };
  });
}

export async function importTransactionsFromCsv(rows: readonly CsvImportRow[], database: LifeOSDatabase = db): Promise<Transaction[]> {
  return database.transaction("rw", database.transactions, database.categories, async () => {
    const categories = await database.categories.toArray(); const records: Transaction[] = []; const now = nowIsoUtc();
    for (const row of rows) {
      if (row.errors.length) throw new Error(`CSV row ${row.rowNumber}: ${row.errors.join(" ")}`);
      if (row.duplicateExistingId || row.duplicateOfRow !== undefined) continue;
      if (!row.transaction) throw new Error(`CSV row ${row.rowNumber} has no valid transaction data.`);
      const category = row.transaction.categoryName?.trim();
      const categoryId = category ? categories.find((item) => !item.archivedAt && item.name.toLocaleLowerCase() === category.toLocaleLowerCase())?.id : undefined;
      if (category && !categoryId) throw new Error(`CSV row ${row.rowNumber}: category “${category}” does not match an existing category.`);
      records.push(transactionSchema.parse({
        id: createId(), date: row.transaction.date, type: row.transaction.type, amountMinor: row.transaction.amountMinor,
        ...(categoryId ? { categoryId } : {}), ...(row.transaction.description ? { description: row.transaction.description } : {}), createdAt: now, updatedAt: now,
      }));
    }
    if (records.length) await database.transactions.bulkAdd(records);
    return records;
  });
}
