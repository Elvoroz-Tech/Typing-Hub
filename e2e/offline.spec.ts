import { test, expect } from "@playwright/test";

test("works offline after first visit (service worker)", async ({ page, context }) => {
  await page.goto("/");
  await page.waitForFunction(() => navigator.serviceWorker?.controller != null || new Promise((r) => setTimeout(r, 3000)));
  await page.reload();
  await context.setOffline(true);
  await page.goto("/drills");
  await expect(page.locator("h1")).toBeVisible();
  await context.setOffline(false);
});

test("Hindi interface switch", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Show the site in Hindi/i }).click();
  await expect(page.getByRole("link", { name: "परीक्षाएँ" }).first()).toBeVisible();
});
