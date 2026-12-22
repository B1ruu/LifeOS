import { z } from "zod";
import { dateOnlySchema, isoTimestampSchema } from "@/domain/schemas";

export const moneyMinorSchema = z.number().int().safe();
export const nonNegativeMoneyMinorSchema = moneyMinorSchema.nonnegative();
export const financeTransactionTypeSchema = z.enum(["income", "expense"]);
export type FinanceTransactionType = z.infer<typeof financeTransactionTypeSchema>;

export const transactionSchema = z.object({
  id: z.string().uuid(),
  type: financeTransactionTypeSchema,
  amountMinor: nonNegativeMoneyMinorSchema,
  categoryId: z.string().uuid().optional(),
  projectId: z.string().uuid().optional(),
  description: z.string().trim().max(1000).optional(),
  date: dateOnlySchema,
  recurringInstanceId: z.string().uuid().optional(),
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
  archivedAt: isoTimestampSchema.optional(),
});
export type Transaction = z.infer<typeof transactionSchema>;

export const financeCategoryTypeSchema = z.enum(["income", "expense", "both"]);
export const financeCategorySchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(100),
  type: financeCategoryTypeSchema,
  color: z.string().max(32).optional(),
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
  archivedAt: isoTimestampSchema.optional(),
});
export type FinanceCategory = z.infer<typeof financeCategorySchema>;

export const budgetSchema = z.object({
  id: z.string().uuid(),
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  amountMinor: nonNegativeMoneyMinorSchema,
  categoryId: z.string().uuid().optional(),
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
  archivedAt: isoTimestampSchema.optional(),
});
export type Budget = z.infer<typeof budgetSchema>;

export const savingsGoalSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(120),
  description: z.string().max(2000).optional(),
  targetMinor: nonNegativeMoneyMinorSchema,
  savedMinor: nonNegativeMoneyMinorSchema.default(0),
  dueDate: dateOnlySchema.optional(),
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
  archivedAt: isoTimestampSchema.optional(),
});
export type SavingsGoal = z.infer<typeof savingsGoalSchema>;

export const recurrenceFrequencySchema = z.enum(["daily", "weekly", "monthly", "yearly"]);
export type RecurrenceFrequency = z.infer<typeof recurrenceFrequencySchema>;
export const recurringTransactionTemplateSchema = z.object({
  id: z.string().uuid(),
  type: financeTransactionTypeSchema,
  amountMinor: nonNegativeMoneyMinorSchema,
  categoryId: z.string().uuid().optional(),
  projectId: z.string().uuid().optional(),
  description: z.string().trim().max(1000).optional(),
  frequency: recurrenceFrequencySchema,
  interval: z.number().int().min(1).max(365),
  startDate: dateOnlySchema,
  endDate: dateOnlySchema.optional(),
  nextOccurrenceDate: dateOnlySchema,
  isActive: z.boolean(),
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
  archivedAt: isoTimestampSchema.optional(),
}).refine((value) => !value.endDate || value.endDate >= value.startDate, { message: "End date must be on or after start date.", path: ["endDate"] });
export type RecurringTransactionTemplate = z.infer<typeof recurringTransactionTemplateSchema>;

export const recurringTransactionInstanceSchema = z.object({
  id: z.string().uuid(),
  templateId: z.string().uuid(),
  occurrenceDate: dateOnlySchema,
  transactionId: z.string().uuid().optional(),
  createdAt: isoTimestampSchema,
});
export type RecurringTransactionInstance = z.infer<typeof recurringTransactionInstanceSchema>;
