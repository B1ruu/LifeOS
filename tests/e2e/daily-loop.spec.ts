import { expect, test } from "@playwright/test";

test("undated tasks stay visible and can be archived and restored on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tasks");
  await page.getByRole("button", { name: "Capture Task" }).first().click();
  await page.getByPlaceholder("What needs to be done?").fill("Call Sam");
  await page.getByRole("button", { name: "Add Task" }).click();
  await expect(page.getByRole("button", { name: "All", exact: true, pressed: true })).toBeVisible();
  await page.getByRole("button", { name: "Archive Call Sam" }).click();
  await expect(page.getByText("Call Sam")).toHaveCount(0);
  await page.getByRole("button", { name: "Archived", exact: true }).click();
  await expect(page.getByRole("button", { name: "Restore Call Sam" })).toBeInViewport();
  await page.reload();
  await page.getByRole("button", { name: "Restore Call Sam" }).click();
  await expect(page.getByText("Call Sam")).toHaveCount(0);
  await page.getByRole("button", { name: "All", exact: true }).click();
  await expect(page.getByRole("button", { name: "Complete Call Sam" })).toBeVisible();
});

test("overview counts scheduled habits and opens the overdue list", async ({ page }) => {
  const now = "2026-12-22T12:00:00Z"; // Tuesday
  await page.clock.setFixedTime(new Date(now));
  const timestamps = { createdAt: now, updatedAt: now };
  const habits = [
    { ...timestamps, id: crypto.randomUUID(), name: "Read", schedule: { type: "daily" } },
    { ...timestamps, id: crypto.randomUUID(), name: "Swim", schedule: { type: "weekdays", weekdays: [3] } },
    { ...timestamps, id: crypto.randomUUID(), name: "Run", schedule: { type: "daily" }, archivedAt: now },
  ];
  const backup = {
    format: "lifeos-backup", version: 1, exportedAt: now,
    data: {
      settings: [{ ...timestamps, id: "local", theme: "dark", currency: "USD", timezone: "UTC", dateFormat: "yyyy-MM-dd", weekStartsOn: 1, dashboardWidgets: [] }],
      projects: [],
      tasks: [{ ...timestamps, id: crypto.randomUUID(), title: "Return books", status: "todo", priority: "medium", dueDate: "2026-12-21", position: 0, tags: [] }],
      habits,
      habitEntries: habits.map((habit) => ({ ...timestamps, id: crypto.randomUUID(), habitId: habit.id, date: "2026-12-22", completed: true })),
    },
  };
  await page.goto("/settings");
  await page.getByLabel("Choose JSON backup file").setInputFiles({
    name: "daily-loop.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(backup)),
  });
  page.once("dialog", (dialog) => void dialog.accept());
  await page.getByRole("button", { name: "Replace workspace" }).click();
  await expect(page.getByText("Backup replace successful.")).toBeVisible();
  await page.goto("/overview");
  const summary = page.getByRole("region", { name: "Daily summary" });
  await expect(summary.getByRole("link", { name: /Habits/ })).toContainText("1/1");
  await expect(page.getByRole("button", { name: "Read", pressed: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Swim" })).toHaveCount(0);
  await summary.getByRole("link", { name: /Overdue/ }).click();
  await expect(page.getByRole("button", { name: "Overdue", pressed: true })).toBeVisible();
  await expect(page.getByText("Return books")).toBeVisible();
});
