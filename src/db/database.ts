import Dexie, { type Table } from "dexie";
import type {
  Habit,
  HabitEntry,
  Project,
  Task,
  UserSettings,
} from "@/domain/schemas";
import type { Budget, FinanceCategory, RecurringTransactionInstance, RecurringTransactionTemplate, SavingsGoal, Transaction } from "@/domain/finance/schemas";
import type { VaultBookmark, VaultNote } from "@/domain/vault/schemas";

export class LifeOSDatabase extends Dexie {
  projects!: Table<Project, string>;
  tasks!: Table<Task, string>;
  habits!: Table<Habit, string>;
  habitEntries!: Table<HabitEntry, string>;
  settings!: Table<UserSettings, string>;
  transactions!: Table<Transaction, string>;
  categories!: Table<FinanceCategory, string>;
  budgets!: Table<Budget, string>;
  savingsGoals!: Table<SavingsGoal, string>;
  recurringTemplates!: Table<RecurringTransactionTemplate, string>;
  recurringInstances!: Table<RecurringTransactionInstance, string>;
  notes!: Table<VaultNote, string>;
  bookmarks!: Table<VaultBookmark, string>;

  constructor(name = "lifeos-db") {
    super(name);

    this.version(1).stores({
      projects: "id, status, archivedAt, dueDate",
      tasks: "id, projectId, status, dueDate, archivedAt, position",
      habits: "id, archivedAt",
      habitEntries: "id, habitId, date, &[habitId+date]",
      settings: "id",
    });

    this.version(2).stores({
      projects: "id, status, archivedAt, dueDate",
      tasks: "id, projectId, status, dueDate, archivedAt, position",
      habits: "id, archivedAt",
      habitEntries: "id, habitId, date, &[habitId+date]",
      settings: "id",
      transactions: "id, date, type, categoryId, projectId, archivedAt",
      categories: "id, type, archivedAt",
      budgets: "id, month, categoryId, archivedAt",
      savingsGoals: "id, archivedAt",
      recurringTemplates: "id, isActive, nextOccurrenceDate",
      recurringInstances: "id, templateId, occurrenceDate, &[templateId+occurrenceDate]",
      notes: "id, projectId, pinned, archivedAt",
      bookmarks: "id, projectId, archivedAt",
    });
  }
}

export const db = new LifeOSDatabase();
