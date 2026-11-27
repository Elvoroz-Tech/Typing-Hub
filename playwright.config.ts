import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests. First time: `npx playwright install chromium`.
 * Runs against a production build: `npm run build && npm run test:e2e`.
 * The pages under test need no database (all flows work offline/guest).
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  retries: 0,
  use: {
    baseURL: process.env.E2E_BASE_URL || "http://localhost:3100",
    trace: "retain-on-failure",
    // Use an installed Chrome instead of downloading one (set PW_CHROME_PATH=/usr/bin/google-chrome).
    ...(process.env.PW_CHROME_PATH ? { launchOptions: { executablePath: process.env.PW_CHROME_PATH } } : {}),
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "phone", use: { ...devices["Pixel 7"] } },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : { command: "npx next start -p 3100", url: "http://localhost:3100", reuseExistingServer: true, timeout: 120_000 },
});
