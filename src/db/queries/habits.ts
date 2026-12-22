import type { LifeOSDatabase } from "@/db/database";
import { db } from "@/db/database";
import { habitEntrySchema, habitSchema, type Habit, type HabitEntry } from "@/domain/schemas";
import { dateOnlySchema } from "@/domain/schemas";
import { createId, nowIsoUtc } from "@/domain/shared/ids";

export async function listHabits(database: LifeOSDatabase = db, includeArchived = false): Promise<Habit[]> {
  const records = await database.habits.toArray();
  return records.filter((habit) => includeArchived || !habit.archivedAt).sort((a, b) => a.name.localeCompare(b.name));
}
export async function createHabit(habit: Habit, database: LifeOSDatabase = db): Promise<Habit> {
  const valid = habitSchema.parse(habit); await database.habits.add(valid); return valid;
}
export async function updateHabit(id: string, changes: Partial<Habit>, database: LifeOSDatabase = db): Promise<Habit> {
  const current = await database.habits.get(id); if (!current) throw new Error("Habit not found");
  const valid = habitSchema.parse({ ...current, ...changes, id, updatedAt: nowIsoUtc() }); await database.habits.put(valid); return valid;
}
export async function archiveHabit(id: string, database: LifeOSDatabase = db): Promise<Habit> { return updateHabit(id, { archivedAt: nowIsoUtc() }, database); }
export async function restoreHabit(id: string, database: LifeOSDatabase = db): Promise<Habit> { return updateHabit(id, { archivedAt: undefined }, database); }
export async function deleteHabit(id: string, database: LifeOSDatabase = db): Promise<void> {
  await database.transaction("rw", database.habits, database.habitEntries, async () => {
    await database.habitEntries.where("habitId").equals(id).delete();
    await database.habits.delete(id);
  });
}
export async function getHabitEntries(habitId: string, database: LifeOSDatabase = db): Promise<HabitEntry[]> {
  return database.habitEntries.where("habitId").equals(habitId).toArray();
}

export async function setHabitCheckIn(habitId: string, date: string, completed: boolean, database: LifeOSDatabase = db): Promise<HabitEntry> {
  dateOnlySchema.parse(date);
  return database.transaction("rw", database.habits, database.habitEntries, async () => {
    if (!(await database.habits.get(habitId))) throw new Error("Habit not found");
    const existing = await database.habitEntries.where("[habitId+date]").equals([habitId, date]).first();
    const now = nowIsoUtc();
    const entry = habitEntrySchema.parse(existing ? { ...existing, completed, updatedAt: now } : {
      id: createId(), habitId, date, completed, createdAt: now, updatedAt: now,
    });
    await database.habitEntries.put(entry);
    return entry;
  });
}

export async function toggleHabitCheckIn(habitId: string, date: string, database: LifeOSDatabase = db): Promise<HabitEntry> {
  dateOnlySchema.parse(date);
  return database.transaction("rw", database.habits, database.habitEntries, async () => {
    if (!(await database.habits.get(habitId))) throw new Error("Habit not found");
    const existing = await database.habitEntries.where("[habitId+date]").equals([habitId, date]).first();
    const now = nowIsoUtc();
    const entry = habitEntrySchema.parse(existing ? { ...existing, completed: !existing.completed, updatedAt: now } : {
      id: createId(), habitId, date, completed: true, createdAt: now, updatedAt: now,
    });
    await database.habitEntries.put(entry);
    return entry;
  });
}
