import { defineConfig, devices } from "@playwright/test"
import { E2E_PORT } from "./e2e/support/env"

/**
 * Each chunk is one project (= one folder under e2e/), and one CI job:
 *   bunx playwright test --project=<chunk>
 * A chunk runs serially against its own freshly seeded server; specs inside a
 * chunk own distinct months of the fixture data (see e2e/fixtures/data.ts).
 */
export const CHUNKS = [
  "smoke",
  "navigation",
  "entry-drawer",
  "compliance",
  "calendar-ops",
  "flextime",
  "statistics",
  "settings",
  "backup",
  "api-reports",
  "a11y",
  "visual",
] as const

const externalBaseURL = process.env.BASE_URL
const baseURL = externalBaseURL ?? `http://127.0.0.1:${E2E_PORT}`

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI
    ? [["blob"], ["github"], ["list"]]
    : [["list"], ["html", { open: "never" }]],
  timeout: 30_000,
  expect: {
    timeout: 5_000,
    toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: "disabled" },
  },
  snapshotPathTemplate:
    "{testDir}/{testFileDir}/__screenshots__/{testFileName}/{arg}{ext}",
  use: {
    baseURL,
    locale: "en-US",
    timezoneId: "Europe/Berlin",
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: CHUNKS.map((chunk) => ({
    name: chunk,
    testDir: `./e2e/${chunk}`,
    use: {
      ...devices["Desktop Chrome"],
      viewport: { width: 1440, height: 900 },
    },
  })),
  // BASE_URL points the suite at an already running app (e.g. the Docker
  // image in CI); otherwise start the production build on a seeded database.
  webServer: externalBaseURL
    ? undefined
    : {
        command: "bun e2e/support/serve.ts",
        url: `${baseURL}/api/health`,
        reuseExistingServer: false,
        timeout: 60_000,
        stdout: "pipe",
        stderr: "pipe",
      },
})
