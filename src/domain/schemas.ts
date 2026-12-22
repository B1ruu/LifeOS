import { z } from "zod";
import { isValidDateOnly } from "@/domain/shared/dates";

export const dateOnlySchema = z
  .string()
  .refine(isValidDateOnly, { message: "Expected valid calendar date in YYYY-MM-DD format." });

export const isoTimestampSchema = z.string().datetime({ offset: true });

export const prioritySchema = z.enum(["low", "medium", "high", "urgent"]);
export type Priority = z.infer<typeof prioritySchema>;

export const projectStatusSchema = z.enum([
  "planned",
  "active",
  "on_hold",
  "completed",
]);
export type ProjectStatus = z.infer<typeof projectStatusSchema>;

export const projectSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1, "Project name is required").max(120),
  description: z.string().max(2000).optional(),
  status: projectStatusSchema,
  priority: prioritySchema,
  startDate: dateOnlySchema.optional(),
  dueDate: dateOnlySchema.optional(),
  color: z.string().max(32).optional(),
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
  archivedAt: isoTimestampSchema.optional(),
});
export type Project = z.infer<typeof projectSchema>;

export const taskStatusSchema = z.enum(["todo", "in_progress", "done"]);
export type TaskStatus = z.infer<typeof taskStatusSchema>;

export const taskSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid().optional(),
  title: z.string().trim().min(1, "Task title is required").max(200),
  description: z.string().max(4000).optional(),
  status: taskStatusSchema,
  priority: prioritySchema,
  dueDate: dateOnlySchema.optional(),
  position: z.number().finite(),
  tags: z.array(z.string().trim().min(1).max(40)),
  completedAt: isoTimestampSchema.optional(),
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
  archivedAt: isoTimestampSchema.optional(),
});
export type Task = z.infer<typeof taskSchema>;

export const isoWeekdaySchema = z.number().int().min(1).max(7);

export const habitScheduleSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("daily") }),
  z.object({
    type: z.literal("weekdays"),
    weekdays: z
      .array(isoWeekdaySchema)
      .min(1, "Select at least one weekday")
      .refine((days) => new Set(days).size === days.length, {
        message: "Weekdays must be unique",
      }),
  }),
  z.object({
    type: z.literal("times_per_week"),
    count: z.number().int().min(1).max(7),
  }),
]);
export type HabitSchedule = z.infer<typeof habitScheduleSchema>;

export const habitSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1, "Habit name is required").max(120),
  description: z.string().max(1000).optional(),
  schedule: habitScheduleSchema,
  color: z.string().max(32).optional(),
  icon: z.string().max(40).optional(),
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
  archivedAt: isoTimestampSchema.optional(),
});
export type Habit = z.infer<typeof habitSchema>;

export const habitEntrySchema = z.object({
  id: z.string().uuid(),
  habitId: z.string().uuid(),
  date: dateOnlySchema,
  completed: z.boolean(),
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
});
export type HabitEntry = z.infer<typeof habitEntrySchema>;

export const themeSchema = z.enum(["dark", "light", "system"]);
export type ThemePreference = z.infer<typeof themeSchema>;

export const userSettingsSchema = z.object({
  id: z.literal("local"),
  theme: themeSchema,
  currency: z.string().regex(/^[A-Z]{3}$/, "Currency must be an ISO 4217 code"),
  timezone: z.string().refine((timeZone) => {
    try {
      new Intl.DateTimeFormat("en", { timeZone });
      return true;
    } catch {
      return false;
    }
  }, "Choose a time zone supported by this browser, such as UTC."),
  dateFormat: z.string().min(1),
  weekStartsOn: isoWeekdaySchema,
  dashboardWidgets: z.array(z.string()),
  lastBackupAt: isoTimestampSchema.optional(),
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
});
export type UserSettings = z.infer<typeof userSettingsSchema>;
