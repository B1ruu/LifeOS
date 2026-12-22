import { expect, test } from "@playwright/test";

test("production build serves valid PWA manifest, activates service worker, and runs offline across routes", async ({
  context,
  page,
  request,
}) => {
  // 1. Verify production webmanifest
  const manifestRes = await request.get("/manifest.webmanifest");
  expect(manifestRes.ok()).toBe(true);
  const manifest = (await manifestRes.json()) as {
    name?: string;
    short_name?: string;
    display?: string;
    start_url?: string;
  };
  expect(manifest.name).toBe("LifeOS");
  expect(manifest.short_name).toBe("LifeOS");
  expect(manifest.display).toBe("standalone");
  expect(manifest.start_url).toBe("/");

  // 2. Load app and wait for Workbox service worker activation & precache
  await page.goto("/overview");
  await expect(page.locator("main")).toBeVisible();

  const swActive = await page.evaluate(async () => {
    if (!("serviceWorker" in navigator)) return false;
    const reg = await navigator.serviceWorker.ready;
    return Boolean(reg.active);
  });
  expect(swActive).toBe(true);

  // Reload once so the activated service worker controls the page
  await page.reload();
  await expect(page.locator("main")).toBeVisible();

  // 3. Go completely offline and verify deep-route navigation + precached lazy chunks
  await context.setOffline(true);

  await page.goto("/overview");
  await expect(page.getByRole("heading", { name: /Good (morning|afternoon|evening)\.|Today\./ })).toBeVisible();

  await page.goto("/tasks");
  await expect(page.getByRole("heading", { name: "Tasks" })).toBeVisible();

  // Create a task while completely offline and verify it in the All view
  await page.getByRole("button", { name: /Capture Task/i }).first().click();
  await page.getByPlaceholder("What needs to be done?").fill("PWA offline task");
  await page.getByRole("button", { name: "Add Task", exact: true }).click();
  await page.getByRole("button", { name: "All", exact: true }).click();
  await expect(page.getByText("PWA offline task")).toBeVisible();

  // Reload /tasks while still offline and verify the task persists in IndexedDB
  await page.reload();
  await page.getByRole("button", { name: "All", exact: true }).click();
  await expect(page.getByText("PWA offline task")).toBeVisible();

  // Verify every remaining lazy-loaded route while fully offline.
  await page.goto("/projects");
  await expect(page.getByRole("heading", { name: "Projects" })).toBeVisible();

  await page.goto("/habits");
  await expect(page.getByRole("heading", { name: "Habits" })).toBeVisible();

  await page.goto("/finance");
  await expect(page.getByRole("heading", { name: "Finance" })).toBeVisible();

  await page.goto("/vault");
  await expect(page.getByRole("heading", { name: "Vault" })).toBeVisible();

  await page.goto("/analytics");
  await expect(page.getByRole("heading", { name: "Analytics" })).toBeVisible();

  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();

  await context.setOffline(false);
});
