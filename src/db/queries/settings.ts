import { db, type LifeOSDatabase } from "@/db/database";
import { userSettingsSchema, type UserSettings } from "@/domain/schemas";
import { nowIsoUtc } from "@/domain/shared/ids";

export function buildDefaultSettings(): UserSettings {
  const now = nowIsoUtc();
  const detectedTimezone =
    typeof Intl !== "undefined"
      ? Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
      : "UTC";

  return {
    id: "local",
    theme: "dark",
    currency: "USD",
    timezone: detectedTimezone,
    dateFormat: "yyyy-MM-dd",
    weekStartsOn: 1,
    dashboardWidgets: ["today_tasks", "overdue_tasks", "today_habits", "active_projects"],
    createdAt: now,
    updatedAt: now,
  };
}

export async function getOrCreateSettings(
  database: LifeOSDatabase = db,
): Promise<UserSettings> {
  const existing = await database.settings.get("local");
  if (existing) {
    return existing;
  }

  const defaults = userSettingsSchema.parse(buildDefaultSettings());
  await database.settings.put(defaults);
  return defaults;
}

export async function updateSettings(
  changes: Partial<Omit<UserSettings, "id" | "createdAt">>,
  database: LifeOSDatabase = db,
): Promise<UserSettings> {
  const current = await getOrCreateSettings(database);
  const next = userSettingsSchema.parse({
    ...current,
    ...changes,
    id: "local",
    updatedAt: nowIsoUtc(),
  });
  await database.settings.put(next);
  return next;
}
