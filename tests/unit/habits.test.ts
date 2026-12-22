import { describe, expect, it } from "vitest";
import { addCalendarDays, getCalendarWeek, isDateScheduled, isoWeekday } from "@/domain/habits/habit-schedule";
import { calculateHabitStreaks } from "@/domain/habits/habit-streaks";
import { calculateHabitStatistics } from "@/domain/habits/habit-statistics";

function streak(schedule: { type: "daily" } | { type: "weekdays"; weekdays: number[] } | { type: "times_per_week"; count: number }, dates: string[], createdAt: string, today: string, weekStartsOn = 1) {
  return calculateHabitStreaks({ schedule, completedDates: dates, createdAt: `${createdAt}T12:00:00Z`, timezone: "UTC", weekStartsOn, now: new Date(`${today}T12:00:00Z`) });
}

describe("habit schedule calendar helpers", () => {
  it("supports daily, weekday, and times-per-week schedules", () => {
    expect(isDateScheduled({ type: "daily" }, "2024-02-29")).toBe(true);
    expect(isDateScheduled({ type: "weekdays", weekdays: [1, 4, 5] }, "2024-02-29")).toBe(true);
    expect(isDateScheduled({ type: "weekdays", weekdays: [1, 4, 5] }, "2024-03-01")).toBe(true);
    expect(isDateScheduled({ type: "weekdays", weekdays: [1, 4, 5] }, "2024-03-02")).toBe(false);
    expect(isDateScheduled({ type: "times_per_week", count: 3 }, "2024-03-02")).toBe(true);
  });
  it("uses date-only ISO weekday and calendar arithmetic across leap/year boundaries", () => {
    expect(isoWeekday("2024-02-29")).toBe(4); expect(addCalendarDays("2024-02-29", 1)).toBe("2024-03-01");
    expect(addCalendarDays("2024-12-31", 1)).toBe("2025-01-01");
    expect(getCalendarWeek("2024-03-03", 1)).toEqual({ start: "2024-02-26", end: "2024-03-03" });
    expect(getCalendarWeek("2024-03-03", 7)).toEqual({ start: "2024-03-03", end: "2024-03-09" });
  });
});

describe("habit streaks", () => {
  it("keeps a daily streak alive through incomplete today and breaks after missed history", () => {
    expect(streak({ type: "daily" }, ["2026-12-20", "2026-12-21"], "2026-12-20", "2026-12-22")).toEqual({ currentStreak: 2, longestStreak: 2 });
    expect(streak({ type: "daily" }, ["2026-12-20", "2026-12-22"], "2026-12-20", "2026-12-22")).toEqual({ currentStreak: 1, longestStreak: 1 });
  });
  it("ignores unscheduled weekdays and incomplete scheduled today", () => {
    expect(streak({ type: "weekdays", weekdays: [1, 3, 5] }, ["2026-12-21", "2026-12-23"], "2026-12-21", "2026-12-24")).toEqual({ currentStreak: 2, longestStreak: 2 });
  });
  it("counts distinct completions per configured calendar week and preserves pending current weeks", () => {
    const schedule = { type: "times_per_week" as const, count: 2 };
    expect(streak(schedule, ["2026-12-21", "2026-12-21", "2026-12-22"], "2026-12-21", "2026-12-23")).toEqual({ currentStreak: 1, longestStreak: 1 });
    expect(streak(schedule, ["2026-12-21", "2026-12-22"], "2026-12-21", "2026-12-28")).toEqual({ currentStreak: 1, longestStreak: 1 });
    expect(streak(schedule, ["2026-12-20", "2026-12-21"], "2026-12-20", "2026-12-22", 7).currentStreak).toBe(1);
    expect(streak(schedule, ["2026-12-25", "2026-12-26"], "2026-12-24", "2026-12-27", 1)).toEqual({ currentStreak: 1, longestStreak: 1 });
  });
  it("continues daily streaks across month and year boundaries", () => {
    expect(streak({ type: "daily" }, ["2026-12-31", "2027-01-01"], "2026-12-31", "2027-01-02")).toEqual({ currentStreak: 2, longestStreak: 2 });
  });
  it("handles timezone and DST transitions with date-only streaks", () => {
    const result = calculateHabitStreaks({ schedule: { type: "daily" }, completedDates: ["2026-03-07", "2026-03-08"], createdAt: "2026-03-07T12:00:00Z", timezone: "America/Los_Angeles", weekStartsOn: 1, now: new Date("2026-03-09T06:30:00Z") });
    expect(result.currentStreak).toBe(2);
  });
  it("returns weekly completion, recent rate, and date-keyed heatmap", () => {
    const result = calculateHabitStatistics({ schedule: { type: "weekdays", weekdays: [1, 2, 3, 4, 5] }, completedDates: ["2026-12-21", "2026-12-22"], createdDate: "2026-12-21", today: "2026-12-23", weekStartsOn: 1, recentDays: 3, heatmapWeeks: 1 });
    expect(result.weekly).toEqual({ completed: 2, target: 3 }); expect(result.recentRate).toBe(67); expect(result.heatmap["2026-12-21"]).toBe(true); expect(result.heatmap["2026-12-23"]).toBe(false);
  });
});
