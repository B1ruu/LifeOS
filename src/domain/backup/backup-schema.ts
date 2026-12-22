import { z } from "zod";
import { habitEntrySchema, habitSchema, projectSchema, taskSchema, userSettingsSchema } from "@/domain/schemas";
import { budgetSchema, financeCategorySchema, recurringTransactionInstanceSchema, recurringTransactionTemplateSchema, savingsGoalSchema, transactionSchema } from "@/domain/finance/schemas";
import { vaultBookmarkSchema, vaultNoteSchema } from "@/domain/vault/schemas";

export const backupDataSchema = z.object({
  projects: z.array(projectSchema),
  tasks: z.array(taskSchema),
  habits: z.array(habitSchema),
  habitEntries: z.array(habitEntrySchema),
  settings: z.array(userSettingsSchema),
  transactions: z.array(transactionSchema).default([]),
  categories: z.array(financeCategorySchema).default([]),
  budgets: z.array(budgetSchema).default([]),
  savingsGoals: z.array(savingsGoalSchema).default([]),
  recurringTemplates: z.array(recurringTransactionTemplateSchema).default([]),
  recurringInstances: z.array(recurringTransactionInstanceSchema).default([]),
  notes: z.array(vaultNoteSchema).default([]),
  bookmarks: z.array(vaultBookmarkSchema).default([]),
});

export const backupEnvelopeSchema = z.object({
  format: z.literal("lifeos-backup"),
  version: z.literal(1),
  exportedAt: z.string().datetime({ offset: true }),
  data: backupDataSchema,
});

export type BackupData = z.infer<typeof backupDataSchema>;
export type BackupDataInput = Pick<BackupData, "projects" | "tasks" | "habits" | "habitEntries" | "settings"> & Partial<Omit<BackupData, "projects" | "tasks" | "habits" | "habitEntries" | "settings">>;
export type BackupEnvelope = z.infer<typeof backupEnvelopeSchema>;
