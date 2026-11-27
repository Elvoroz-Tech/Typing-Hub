import { test, expect } from "@playwright/test";

test("Real Exam preset → keyboard check → strict TCS screen", async ({ page }) => {
  await page.goto("/exams/ssc-chsl-typing-test");
  await page.getByRole("button", { name: /Real Exam/i }).first().click();
  await expect(page.getByRole("switch", { name: /Real Exam Mode/i })).toHaveAttribute("aria-checked", "true");
  await page.getByRole("button", { name: /Start .*minute test/i }).click();
  // keyboard check is part of Real Exam Mode
  await expect(page.getByRole("heading", { name: /Keyboard check/i })).toBeVisible();
  await page.getByRole("button", { name: /Skip check/i }).click();
  // trial round, then strict screen
  await expect(page.getByText(/Trial round/i).first()).toBeVisible();
  await expect(page.locator(".th-examview--tcs")).toBeVisible();
  await expect(page.locator(".th-examview-passage .is-now")).toHaveCount(0); // no highlighting
  await page.locator(".th-examview-input").pressSequentially("The ", { delay: 30 });
  await expect(page.getByRole("button", { name: /Submit unlocks at 00:00/i })).toBeDisabled();
});

test("Easy Practice shows highlighting and allows early submit", async ({ page }) => {
  await page.goto("/exams/ssc-chsl-typing-test");
  await page.getByRole("button", { name: /Easy Practice/i }).first().click();
  await page.getByRole("button", { name: /1-minute warm-up/i }).click();
  const input = page.locator("textarea").first();
  await input.pressSequentially("abc ", { delay: 30 });
  await page.getByRole("button", { name: /^Submit$/ }).click();
  await expect(page.getByText(/How was this scored/i)).toBeVisible();
  await expect(page.getByText(/Your next 3 steps/i)).toBeVisible();
});
