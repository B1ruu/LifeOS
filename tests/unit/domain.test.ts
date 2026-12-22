import { describe, expect, it } from "vitest";
import {
  habitScheduleSchema,
  projectSchema,
  taskSchema,
  userSettingsSchema,
} from "@/domain/schemas";
import { formatDateOnlyInTimezone, isValidDateOnly } from "@/domain/shared/dates";
import { createId, nowIsoUtc } from "@/domain/shared/ids";

describe("domain date utilities", () => {
  it("validates real calendar dates and rejects invalid ones", () => {
    expect(isValidDateOnly("2026-12-22")).toBe(true);
    expect(isValidDateOnly("2024-02-29")).toBe(true);
    expect(isValidDateOnly("2026-02-29")).toBe(false);
    expect(isValidDateOnly("2026-13-01")).toBe(false);
    expect(isValidDateOnly("22-12-2026")).toBe(false);
  });

  it("formats date-only values in explicit timezones", () => {
    const instant = new Date("2026-12-22T22:30:00.000Z");
    expect(formatDateOnlyInTimezone(instant, "UTC")).toBe("2026-12-22");
    expect(formatDateOnlyInTimezone(instant, "Asia/Kolkata")).toBe("2026-12-23");
  });
});

describe("domain Zod schemas", () => {
  it("accepts valid v0.5 project, task, habit schedule, and settings payloads", () => {
    const now = nowIsoUtc();
    const projectId = createId();

    expect(
      projectSchema.parse({
        id: projectId,
        name: "LifeOS v0.5",
        status: "active",
        priority: "high",
        dueDate: "2027-01-15",
        createdAt: now,
        updatedAt: now,
      }).name,
    ).toBe("LifeOS v0.5");

    expect(
      taskSchema.parse({
        id: createId(),
        projectId,
        title: "Bootstrap foundation",
        status: "todo",
        priority: "medium",
        position: 0,
        tags: ["foundation"],
        createdAt: now,
        updatedAt: now,
      }).title,
    ).toBe("Bootstrap foundation");

    expect(habitScheduleSchema.parse({ type: "daily" })).toEqual({ type: "daily" });
    expect(habitScheduleSchema.parse({ type: "weekdays", weekdays: [1, 3, 5] })).toEqual({
      type: "weekdays",
      weekdays: [1, 3, 5],
    });
    expect(habitScheduleSchema.parse({ type: "times_per_week", count: 4 })).toEqual({
      type: "times_per_week",
      count: 4,
    });

    expect(
      userSettingsSchema.parse({
        id: "local",
        theme: "dark",
        currency: "INR",
        timezone: "Asia/Kolkata",
        dateFormat: "yyyy-MM-dd",
        weekStartsOn: 1,
        dashboardWidgets: ["today_tasks"],
        createdAt: now,
        updatedAt: now,
      }).currency,
    ).toBe("INR");
  });

  it("rejects duplicate weekdays and out-of-range times_per_week counts", () => {
    expect(() =>
      habitScheduleSchema.parse({ type: "weekdays", weekdays: [1, 1] }),
    ).toThrow();
    expect(() =>
      habitScheduleSchema.parse({ type: "times_per_week", count: 8 }),
    ).toThrow();
  });
});
