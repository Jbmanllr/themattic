import { defineConfig } from "@playwright/test"

const isCI = Boolean(process.env.CI)
const externalBaseURL = process.env.PLAYWRIGHT_BASE_URL?.trim().replace(
  /\/+$/,
  ""
)

export default defineConfig({
  testDir: ".",
  testMatch: [
    "packages/core/tests/**/*.spec.{ts,mjs}",
    "tests/e2e/**/*.spec.{ts,mjs}",
    "tests/audit/**/*.spec.{ts,mjs}",
  ],
  fullyParallel: false,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  workers: isCI ? 2 : 4,
  timeout: 60_000,
  outputDir: "test-results",
  reporter: [
    ["list"],
    ["json", { outputFile: "test-results/results.json" }],
    ["junit", { outputFile: "test-results/junit.xml" }],
    ["html", { outputFolder: "playwright-report", open: "never" }],
  ],
  use: {
    baseURL: externalBaseURL || "http://127.0.0.1:4173",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: externalBaseURL
    ? undefined
    : {
        command:
          "pnpm exec vite preview --host 127.0.0.1 --port 4173 --strictPort",
        url: "http://127.0.0.1:4173/",
        reuseExistingServer: !isCI,
        timeout: 60_000,
      },
  projects: [
    {
      name: "chromium",
      use: { browserName: "chromium" },
    },
    {
      name: "webkit",
      use: { browserName: "webkit" },
      testIgnore: ["**/examples-layout.spec.*"],
    },
  ],
})
