import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("full beta journey: create linked project data, export backup, wipe, restore, and verify offline", async ({
  context,
  page,
}) => {
  // 1. Create a project
  await page.goto("/projects");
  await page.getByRole("button", { name: /New Project|Create Project/i }).first().click();
  await page.getByPlaceholder("Project identifier").fill("Beta Launch");
  await page.getByPlaceholder("Intent / Objectives").fill("Private beta readiness");
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.getByRole("link", { name: "Beta Launch" })).toBeVisible();

  // 2. Open project detail and add a scoped task
  await page.getByRole("link", { name: "Beta Launch" }).click();
  await expect(page.getByRole("heading", { name: "Beta Launch" })).toBeVisible();
  await page.getByPlaceholder("Queue item for this project…").fill("Verify backup restore");
  await page.getByRole("button", { name: /Add to Scope/i }).click();
  await expect(page.getByText("Verify backup restore")).toBeVisible();

  // 3. Record a finance transaction linked to the project
  await page.goto("/finance");
  await page.getByLabel("Transaction type").selectOption("income");
  await page.getByPlaceholder(/Amount \(/i).fill("450.00");
  await page.getByPlaceholder("Description").fill("Beta sponsor");
  await page.getByLabel("Project", { exact: true }).selectOption({ label: "Beta Launch" });
  await page.locator("form button[type='submit']").first().click();
  await expect(page.getByText("Beta sponsor")).toBeVisible();

  // 4. Save a pinned Vault note linked to the project
  await page.goto("/vault");
  await page.getByPlaceholder("Note title").fill("Beta Feedback Log");
  await page.getByPlaceholder(/Write plain text or Markdown/i).fill("All local-first flows verified.");
  await page.getByRole("button", { name: "Pin", exact: true }).click();
  await page.getByRole("button", { name: /Save Note/i }).click();
  await expect(page.getByRole("heading", { name: "Beta Feedback Log" })).toBeVisible();

  // 5. Export JSON backup from Settings
  await page.goto("/settings");
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export Workspace State" }).click();
  const download = await downloadPromise;
  const backupPath = await download.path();
  if (!backupPath) throw new Error("Exported backup file path missing");
  const backupContent = await readFile(backupPath, "utf8");

  // 6. Wipe IndexedDB and reload to simulate a clean browser
  await page.evaluate(async () => {
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.deleteDatabase("lifeos-db");
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
      req.onblocked = () => resolve();
    });
  });
  await page.goto("/projects");
  await expect(page.getByText("No projects yet")).toBeVisible();

  // 7. Restore via Replace in Settings
  await page.goto("/settings");
  page.once("dialog", (dialog) => void dialog.accept());
  await page.getByLabel("Choose JSON backup file").setInputFiles({
    name: "lifeos-beta-restore.json",
    mimeType: "application/json",
    buffer: Buffer.from(backupContent),
  });
  await expect(page.getByRole("heading", { name: "Backup preview" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Backup record counts" })).toContainText("Projects: 1");
  await expect(page.getByRole("list", { name: "Backup record counts" })).toContainText("Transactions: 1");
  await expect(page.getByRole("list", { name: "Backup record counts" })).toContainText("Notes: 1");
  await page.getByRole("button", { name: "Replace workspace" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Backup replace successful." })).toBeVisible();

  // 8. Verify restored records persist and work offline (local IndexedDB writes)
  await page.goto("/projects");
  await expect(page.getByRole("link", { name: "Beta Launch" })).toBeVisible();
  await page.getByRole("link", { name: "Beta Launch" }).click();
  await expect(page.getByText("Verify backup restore")).toBeVisible();

  await context.setOffline(true);
  await page.getByPlaceholder("Queue item for this project…").fill("Offline captured task");
  await page.getByRole("button", { name: /Add to Scope/i }).click();
  await expect(page.getByText("Offline captured task")).toBeVisible();
  await context.setOffline(false);
});
