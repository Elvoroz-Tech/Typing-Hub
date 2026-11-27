import { test, expect } from "@playwright/test";

test("keyboard check detects keys", async ({ page }) => {
  await page.goto("/keyboard-check");
  await page.locator(".th-kc-board").click();
  for (const k of ["a", "s", "d", "f"]) await page.keyboard.press(k);
  await expect(page.locator(".th-kc-key.is-ok")).toHaveCount(4);
});

test("Hindi keyboard converts Remington keys", async ({ page }) => {
  await page.goto("/hindi-keyboard");
  const pad = page.locator("#th-hk-pad");
  await pad.click();
  await page.keyboard.type("Hkkjr");
  await expect(pad).toHaveValue("भारत");
});

test("Kruti Dev converter", async ({ page }) => {
  await page.goto("/hindi-keyboard");
  await page.getByPlaceholder("Hkkjr ljdkj").fill("Hkkjr ljdkj");
  await expect(page.locator("textarea[readonly]")).toHaveValue("भारत सरकार");
});

test("steno reader mode runs and moves to transcription", async ({ page }) => {
  await page.goto("/steno");
  await page.getByRole("button", { name: /Custom speed/i }).click();
  await page.getByRole("button", { name: /A person reads/i }).click();
  await page.getByRole("button", { name: "2 min" }).click();
  await page.getByRole("button", { name: /Start dictation/i }).click();
  await expect(page.getByText(/Read aloud at this pace/i)).toBeVisible();
  await page.getByRole("button", { name: /End dictation/i }).click();
  await page.getByRole("button", { name: /Start transcription/i }).click();
  await expect(page.locator(".th-examview--paper")).toBeVisible();
});

test("paper mode hides the passage and offers print + phone", async ({ page }) => {
  await page.goto("/exams/delhi-police-head-constable-ministerial-typing-test");
  await page.getByRole("button", { name: /1-minute warm-up/i }).click();
  await expect(page.getByText(/Paper mode: read the passage/i)).toBeVisible();
  await expect(page.getByRole("button", { name: /Print passage/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /Open passage on phone/i })).toBeVisible();
});

test("10-key test counts entries", async ({ page }) => {
  await page.goto("/10-key-test");
  await page.getByRole("button", { name: /Start 10-key test/i }).click();
  const first = await page.locator(".th-tenkey-list li.is-now").innerText();
  await page.locator(".th-tenkey-input").fill(first);
  await page.locator(".th-tenkey-input").press("Enter");
  await expect(page.locator(".th-tenkey-list li.is-ok")).toHaveCount(1);
});
