import "fake-indexeddb/auto";
import { afterEach, describe, expect, it } from "vitest";
import { exportBackup, importBackup } from "@/db/backup";
import { LifeOSDatabase } from "@/db/database";
import { getOrCreateSettings } from "@/db/queries/settings";
import { createId, nowIsoUtc } from "@/domain/shared/ids";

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

describe("Large workspace backup, restore, and merge stress test", () => {
  it("exports, wipes, replaces, and idempotently merges 1,000+ linked records", async () => {
    const testDb = createTestDb(`lifeos-large-workspace-${createId()}`);
    const now = nowIsoUtc();
    await getOrCreateSettings(testDb);

    const projectIds = Array.from({ length: 20 }, () => createId());
    await testDb.projects.bulkAdd(
      projectIds.map((id, i) => ({
        id,
        name: `Project ${i + 1}`,
        description: `Scope for project ${i + 1}`,
        status: i % 5 === 0 ? "completed" : "active",
        priority: i % 3 === 0 ? "high" : "medium",
        createdAt: now,
        updatedAt: now,
      })),
    );

    const tasks = Array.from({ length: 240 }, (_, i) => ({
      id: createId(),
      projectId: projectIds[i % projectIds.length],
      title: `Task #${i + 1}`,
      status: i % 4 === 0 ? ("done" as const) : ("todo" as const),
      priority: i % 3 === 0 ? ("high" as const) : ("medium" as const),
      position: i + 1,
      tags: i % 2 === 0 ? ["rc", "focus"] : [],
      createdAt: now,
      updatedAt: now,
    }));
    await testDb.tasks.bulkAdd(tasks);

    const habitIds = Array.from({ length: 15 }, () => createId());
    await testDb.habits.bulkAdd(
      habitIds.map((id, i) => ({
        id,
        name: `Habit ${i + 1}`,
        schedule: { type: "daily" as const },
        createdAt: now,
        updatedAt: now,
      })),
    );

    const habitEntries = [];
    for (let h = 0; h < habitIds.length; h += 1) {
      const habitId = habitIds[h];
      if (!habitId) continue;
      for (let d = 1; d <= 20; d += 1) {
        const day = String(d).padStart(2, "0");
        habitEntries.push({
          id: createId(),
          habitId,
          date: `2026-12-${day}`,
          completed: (h + d) % 2 === 0,
          createdAt: now,
          updatedAt: now,
        });
      }
    }
    await testDb.habitEntries.bulkAdd(habitEntries);

    const categoryIds = Array.from({ length: 12 }, () => createId());
    await testDb.categories.bulkAdd(
      categoryIds.map((id, i) => ({
        id,
        name: `Category ${i + 1}`,
        type: i < 4 ? ("income" as const) : ("expense" as const),
        createdAt: now,
        updatedAt: now,
      })),
    );

    const transactions = Array.from({ length: 300 }, (_, i) => {
      const day = String((i % 28) + 1).padStart(2, "0");
      const isIncome = i % 5 === 0;
      const categoryId = isIncome
        ? categoryIds[i % 4]
        : categoryIds[4 + (i % 8)];
      return {
        id: createId(),
        type: isIncome ? ("income" as const) : ("expense" as const),
        amountMinor: 500 + (i % 50) * 100,
        categoryId,
        projectId: projectIds[i % projectIds.length],
        description: `Transaction ${i + 1}`,
        date: `2026-12-${day}`,
        createdAt: now,
        updatedAt: now,
      };
    });
    await testDb.transactions.bulkAdd(transactions);

    await testDb.budgets.bulkAdd(
      categoryIds.slice(4).map((categoryId, i) => ({
        id: createId(),
        month: "2026-12",
        amountMinor: 50_000 + i * 5_000,
        categoryId,
        createdAt: now,
        updatedAt: now,
      })),
    );

    await testDb.savingsGoals.bulkAdd(
      Array.from({ length: 10 }, (_, i) => ({
        id: createId(),
        name: `Goal ${i + 1}`,
        targetMinor: 100_000,
        savedMinor: i * 10_000,
        createdAt: now,
        updatedAt: now,
      })),
    );

    await testDb.notes.bulkAdd(
      Array.from({ length: 60 }, (_, i) => ({
        id: createId(),
        projectId: projectIds[i % projectIds.length],
        title: `Note ${i + 1}`,
        content: `Markdown body for note ${i + 1}.`,
        tags: ["release-candidate"],
        pinned: i < 5,
        createdAt: now,
        updatedAt: now,
      })),
    );

    await testDb.bookmarks.bulkAdd(
      Array.from({ length: 40 }, (_, i) => ({
        id: createId(),
        projectId: projectIds[i % projectIds.length],
        title: `Bookmark ${i + 1}`,
        url: `https://example.com/resource/${i + 1}`,
        tags: ["ref"],
        createdAt: now,
        updatedAt: now,
      })),
    );

    // 1. Export full snapshot
    const backup = await exportBackup(testDb);
    const serialized = JSON.stringify(backup);
    expect(serialized.length).toBeGreaterThan(100_000);
    expect(serialized.length).toBeLessThan(25 * 1024 * 1024);

    // 2. Restore into a brand-new database via Replace
    const restoredDb = createTestDb(`lifeos-large-restored-${createId()}`);
    const parsedPayload: unknown = JSON.parse(serialized);
    const preview = await importBackup(parsedPayload, "replace", restoredDb);

    expect(preview.counts.projects).toBe(20);
    expect(preview.counts.tasks).toBe(240);
    expect(preview.counts.habits).toBe(15);
    expect(preview.counts.habitEntries).toBe(300);
    expect(preview.counts.categories).toBe(12);
    expect(preview.counts.transactions).toBe(300);
    expect(preview.counts.budgets).toBe(8);
    expect(preview.counts.savingsGoals).toBe(10);
    expect(preview.counts.notes).toBe(60);
    expect(preview.counts.bookmarks).toBe(40);

    expect(await restoredDb.projects.count()).toBe(20);
    expect(await restoredDb.tasks.count()).toBe(240);
    expect(await restoredDb.habitEntries.count()).toBe(300);
    expect(await restoredDb.transactions.count()).toBe(300);
    expect(await restoredDb.notes.count()).toBe(60);
    expect(await restoredDb.bookmarks.count()).toBe(40);

    // 3. Re-import via Merge and confirm zero duplicates
    await importBackup(parsedPayload, "merge", restoredDb);
    expect(await restoredDb.projects.count()).toBe(20);
    expect(await restoredDb.tasks.count()).toBe(240);
    expect(await restoredDb.habitEntries.count()).toBe(300);
    expect(await restoredDb.transactions.count()).toBe(300);
    expect(await restoredDb.notes.count()).toBe(60);
    expect(await restoredDb.bookmarks.count()).toBe(40);
  });
});
