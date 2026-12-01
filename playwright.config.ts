import { defineConfig, devices } from "@playwright/test";

const UI_BASE_URL  = process.env.UI_BASE_URL || process.env.BASE_URL || "http://127.0.0.1:5173";

export default defineConfig({
  testDir: "./tests",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,

  reporter: [
    ["list"],
    [
      "json",
      {
        outputFile: process.env.PLAYWRIGHT_JSON_OUTPUT_FILE || "test-results/test-results.json"
      }
    ],
    ["html", { open: "never" }],
  ],

  use: {
    baseURL: UI_BASE_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },

  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
