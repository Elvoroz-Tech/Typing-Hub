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

test("Hindi interface switch — keep English typing", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Show the site in Hindi/i }).click();
  // v2.4: the site asks whether typing should switch to Hindi as well.
  await expect(page.getByRole("dialog")).toContainText("टाइपिंग की भाषा भी हिंदी करें");
  await page.getByRole("button", { name: /नहीं, टाइपिंग अंग्रेज़ी में रखें/ }).click();
  await expect(page.getByRole("link", { name: "परीक्षाएँ" }).first()).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("th.typing.lang.v1"))).toBe('"english"');
});

test("Hindi interface switch — Hindi typing with Remington GAIL", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Show the site in Hindi/i }).click();
  await page.getByRole("button", { name: /हाँ, टाइपिंग भी हिंदी में/ }).click();
  await expect(page.locator(".th-stage.th-hindi")).toBeVisible();
  const opts = await page.evaluate(() => JSON.parse(localStorage.getItem("th.practice.options.v1.exam") || "{}"));
  expect(opts.hindiLayout).toBe("remington");
});
