import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

const routes = [
  { path: "/overview", heading: /Good (morning|afternoon|evening)|Today/ },
  { path: "/tasks", heading: "Tasks" },
  { path: "/projects", heading: "Projects" },
  { path: "/habits", heading: "Habits" },
  { path: "/finance", heading: "Finance" },
  { path: "/vault", heading: "Vault" },
  { path: "/analytics", heading: "Analytics" },
  { path: "/settings", heading: "Settings" },
] as const;

test("all module routes render one main landmark and their page heading", async ({ page }) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  for (const route of routes) {
    await page.goto(route.path);
    await expect(page.getByRole("main")).toHaveCount(1);
    await expect(page.getByRole("heading", { name: route.heading }).first()).toBeVisible();
  }

  expect(pageErrors).toEqual([]);
});

test("keyboard command palette navigates to a module", async ({ page }) => {
  await page.goto("/overview");
  await expect(page.getByRole("region", { name: "Daily summary" })).toBeVisible();
  await page.keyboard.press("Control+k");

  const dialog = page.getByRole("dialog", { name: "Command Palette" });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel("Search LifeOS or choose a command").fill("Finance");
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(/\/finance$/);
  await expect(page.getByRole("heading", { name: "Finance" })).toBeVisible();
});

test("mobile command palette trigger has an accessible name and opens the dialog", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/overview");

  await page.getByRole("button", { name: "Open command palette" }).click();
  await expect(page.getByRole("dialog", { name: "Command Palette" })).toBeVisible();
});

test("module routes fit a narrow mobile viewport without page-level horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });

  for (const route of routes) {
    await page.goto(route.path);
    await expect(page.getByRole("heading", { name: route.heading }).first()).toBeVisible();
    const dimensions = await page.evaluate(() => ({
      viewportWidth: document.documentElement.clientWidth,
      contentWidth: document.documentElement.scrollWidth,
    }));
    expect(dimensions.contentWidth, `${route.path} should fit the viewport`).toBeLessThanOrEqual(dimensions.viewportWidth);
  }
});

test("settings rejects non-JSON backup files with an actionable error", async ({ page }) => {
  await page.goto("/settings");
  await expect(page.getByRole("status")).toContainText("No backup has been exported yet");
  await page.getByLabel("Choose JSON backup file").setInputFiles({
    name: "notes.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("not a backup"),
  });

  await expect(page.getByRole("alert")).toHaveText("Choose a LifeOS backup file with a .json extension.");
});

test("settings explains malformed JSON and previews valid backup counts", async ({ page }) => {
  await page.goto("/settings");
  const input = page.getByLabel("Choose JSON backup file");
  await input.setInputFiles({ name: "broken.json", mimeType: "application/json", buffer: Buffer.from("{bad") });
  await expect(page.getByRole("alert")).toContainText("selected file is not valid JSON");

  const backup = {
    format: "lifeos-backup",
    version: 1,
    exportedAt: "2026-12-22T12:00:00.000Z",
    data: { projects: [], tasks: [], habits: [], habitEntries: [], settings: [] },
  };
  await input.setInputFiles({ name: "empty-lifeos.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(backup)) });
  await expect(page.getByRole("heading", { name: "Backup preview" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Backup record counts" })).toContainText("Projects: 0");
  await expect(page.getByRole("button", { name: "Merge backup" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Replace workspace" })).toBeEnabled();
});

test("command palette traps focus and restores it when dismissed", async ({ page }) => {
  await page.goto("/overview");
  const trigger = page.getByRole("button", { name: "Open command palette" });
  await trigger.focus();
  await page.keyboard.press("Control+k");

  const dialog = page.getByRole("dialog", { name: "Command Palette" });
  const search = dialog.getByLabel("Search LifeOS or choose a command");
  await expect(search).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(dialog.locator(":focus")).toHaveCount(1);
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("settings exports a named, parseable JSON backup", async ({ page }) => {
  await page.goto("/settings");
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export Workspace State" }).click();
  const download = await downloadPromise;

  expect(download.suggestedFilename()).toMatch(/^lifeos-backup-\d{4}-\d{2}-\d{2}\.json$/);
  const path = await download.path();
  if (path === null) throw new Error("The downloaded backup has no readable path.");
  const payload: unknown = JSON.parse(await readFile(path, "utf8"));
  expect(payload).toMatchObject({ format: "lifeos-backup", version: 1 });
  await expect(page.getByRole("status")).toContainText("Backup exported.");
});
