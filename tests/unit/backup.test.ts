import { describe, expect, it } from "vitest";
import { parseBackupJson, validateBackup } from "@/domain/backup/backup-validation";
import type { BackupEnvelope } from "@/domain/backup/backup-schema";
import { createId } from "@/domain/shared/ids";

function fixture(): BackupEnvelope {
  const now = "2026-12-22T12:00:00.000Z"; const projectId = createId(); const habitId = createId();
  return { format: "lifeos-backup", version: 1, exportedAt: now, data: {
    projects: [{ id: projectId, name: "Study", status: "active", priority: "medium", createdAt: now, updatedAt: now }],
    tasks: [{ id: createId(), projectId, title: "Read", status: "todo", priority: "low", position: 0, tags: ["book"], createdAt: now, updatedAt: now }],
    habits: [{ id: habitId, name: "Walk", schedule: { type: "daily" }, createdAt: now, updatedAt: now }],
    habitEntries: [{ id: createId(), habitId, date: "2026-12-22", completed: true, createdAt: now, updatedAt: now }],
    settings: [{ id: "local", theme: "dark", currency: "USD", timezone: "UTC", dateFormat: "yyyy-MM-dd", weekStartsOn: 1, dashboardWidgets: [], createdAt: now, updatedAt: now }],
    transactions: [], categories: [], budgets: [], savingsGoals: [], recurringTemplates: [], recurringInstances: [], notes: [], bookmarks: [],
  } };
}

describe("versioned backup validation", () => {
  it("parses a valid v1 envelope and reports record counts", () => {
    const result = validateBackup(fixture()); expect(result.valid).toBe(true);
    if (result.valid) expect(result.preview.counts).toEqual({ projects: 1, tasks: 1, habits: 1, habitEntries: 1, settings: 1, transactions: 0, categories: 0, budgets: 0, savingsGoals: 0, recurringTemplates: 0, recurringInstances: 0, notes: 0, bookmarks: 0 });
  });
  it("imports v0.5 v1 envelopes by defaulting missing v1.0 arrays to empty", () => {
    const data = fixture();
    const { transactions: _transactions, categories: _categories, budgets: _budgets, savingsGoals: _savingsGoals, recurringTemplates: _recurringTemplates, recurringInstances: _recurringInstances, notes: _notes, bookmarks: _bookmarks, ...legacyData } = data.data;
    const result = validateBackup({ ...data, data: legacyData });
    expect(result.valid).toBe(true);
    if (result.valid) expect(result.data.data.transactions).toEqual([]);
  });
  it("rejects unsupported future versions and malformed JSON/records cleanly", () => {
    expect(validateBackup({ ...fixture(), version: 2 }).valid).toBe(false);
    const malformed = parseBackupJson("{oops"); expect(malformed.valid).toBe(false);
    if (!malformed.valid) expect(malformed.errors[0]).toContain("not valid JSON");
    expect(validateBackup({ ...fixture(), data: { ...fixture().data, projects: [{ name: "broken" }] } }).valid).toBe(false);
  });
  it("rejects time zones that would break date displays after a restore", () => {
    const backup = fixture();
    backup.data.settings[0]!.timezone = "Invalid/Zone";
    const result = validateBackup(backup);
    expect(result.valid).toBe(false);
    if (!result.valid) expect(result.errors.join(" ")).toContain("settings.0.timezone");
  });
  it("detects duplicate record IDs and duplicate habit/date keys", () => {
    const data = fixture(); const duplicate = { ...data.data.tasks[0]!, id: data.data.tasks[0]!.id };
    const duplicateIds = validateBackup({ ...data, data: { ...data.data, tasks: [duplicate, duplicate] } });
    expect(duplicateIds.valid).toBe(false); if (!duplicateIds.valid) expect(duplicateIds.errors.join(" ")).toContain("Duplicate tasks ID");
    const habitEntry = data.data.habitEntries[0]!; const sameDay = { ...habitEntry, id: createId() };
    const duplicatedCheckIn = validateBackup({ ...data, data: { ...data.data, habitEntries: [habitEntry, sameDay] } });
    expect(duplicatedCheckIn.valid).toBe(false);
  });
  it("detects broken references and reports existing ID conflicts", () => {
    const data = fixture(); const missingProject = createId(); const missingHabit = createId();
    const broken = validateBackup({ ...data, data: { ...data.data, tasks: [{ ...data.data.tasks[0]!, projectId: missingProject }], habitEntries: [{ ...data.data.habitEntries[0]!, habitId: missingHabit }] } });
    expect(broken.valid).toBe(false); if (!broken.valid) expect(broken.errors.join(" ")).toContain("references missing");
    const valid = validateBackup(data, data.data); expect(valid.valid).toBe(true);
    if (valid.valid) { expect(valid.preview.conflicts.length).toBe(5); expect(valid.preview.warnings).toEqual([]); }
  });
  it("detects Finance, recurring, and Vault foreign-reference errors", () => {
    const data = fixture();
    const bad = validateBackup({ ...data, data: {
      ...data.data,
      transactions: [{ id: createId(), type: "expense", amountMinor: 10, date: "2026-12-22", projectId: createId(), categoryId: createId(), createdAt: data.exportedAt, updatedAt: data.exportedAt }],
      budgets: [{ id: createId(), month: "2026-12", amountMinor: 100, categoryId: createId(), createdAt: data.exportedAt, updatedAt: data.exportedAt }],
      recurringTemplates: [{ id: createId(), type: "expense", amountMinor: 100, categoryId: createId(), frequency: "monthly", interval: 1, startDate: "2026-12-01", nextOccurrenceDate: "2026-12-01", isActive: true, createdAt: data.exportedAt, updatedAt: data.exportedAt }],
      recurringInstances: [{ id: createId(), templateId: createId(), occurrenceDate: "2026-12-22", createdAt: data.exportedAt }],
      notes: [{ id: createId(), projectId: createId(), title: "Missing project", content: "", tags: [], pinned: false, createdAt: data.exportedAt, updatedAt: data.exportedAt }],
      bookmarks: [{ id: createId(), projectId: createId(), title: "Missing project", url: "https://example.com", tags: [], createdAt: data.exportedAt, updatedAt: data.exportedAt }],
    } });
    expect(bad.valid).toBe(false); if (!bad.valid) expect(bad.errors.join(" ")).toContain("references missing");
  });
});
