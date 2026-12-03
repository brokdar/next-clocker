#!/usr/bin/env bun
/**
 * Regenerate the README screenshots in docs/images/ from mock data.
 *
 * Usage: bun run build && bun run screenshots
 *
 * Starts the production standalone server with MOCK_DATA=true on a throwaway
 * DATA_DIR (so only dummy data is ever captured), then captures the main
 * screens in light and dark mode.
 */
import { chromium, type Page } from "@playwright/test"
import { spawn } from "child_process"
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync } from "fs"
import { tmpdir } from "os"
import { join } from "path"

const PORT = Number(process.env.SCREENSHOT_PORT ?? 3200)
const BASE_URL = `http://127.0.0.1:${PORT}`
const OUT_DIR = join(process.cwd(), "docs", "images")
const VIEWPORT = { width: 1440, height: 900 }

const root = process.cwd()
const standalone = join(root, ".next", "standalone")
if (!existsSync(join(standalone, "server.js"))) {
  console.error("No production build found. Run `bun run build` first.")
  process.exit(1)
}
for (const [from, to] of [
  [join(root, ".next", "static"), join(standalone, ".next", "static")],
  [join(root, "public"), join(standalone, "public")],
  [join(root, "drizzle"), join(standalone, "drizzle")],
]) {
  if (!existsSync(to) && existsSync(from)) cpSync(from, to, { recursive: true })
}

const dataDir = mkdtempSync(join(tmpdir(), "clocker-screenshots-"))
const server = spawn("node", ["server.js"], {
  cwd: standalone,
  stdio: ["ignore", "ignore", "inherit"],
  env: {
    ...process.env,
    NODE_ENV: "production",
    PORT: String(PORT),
    HOSTNAME: "127.0.0.1",
    DATA_DIR: dataDir,
    MOCK_DATA: "true",
    LOG_LEVEL: "warn",
  },
})

async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(`${BASE_URL}/api/health`)).ok) return
    } catch {
      // not up yet
    }
    await Bun.sleep(500)
  }
  throw new Error("Server did not become healthy")
}

/** A day in the month with several logs, so the drawer shows something rich. */
async function pickShowcaseDay(year: number, month: number): Promise<string> {
  const res = await fetch(
    `${BASE_URL}/api/v1/entries?year=${year}&month=${month}`
  )
  const entries = (await res.json()) as {
    day: string
    type: string
    logs: unknown[]
  }[]
  const rich = entries.find((e) => e.type === "work" && e.logs.length >= 2)
  const any = entries.find((e) => e.type === "work")
  if (!rich && !any) throw new Error("No work entries in mock data")
  return (rich ?? any)!.day
}

async function capture(page: Page, name: string, { top = true } = {}) {
  // Let charts and transitions settle; fonts must be loaded for crisp text
  await page.evaluate(() => document.fonts.ready)
  await page.waitForLoadState("networkidle")
  // The calendar scrolls to today's row on load; show the page from the top
  if (top)
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }))
  await page.screenshot({ path: join(OUT_DIR, `${name}.png`) })
  console.log(`  docs/images/${name}.png`)
}

try {
  await waitForServer()
  mkdirSync(OUT_DIR, { recursive: true })

  const now = new Date()
  const year = now.getFullYear()
  const month = now.getMonth() + 1
  const showcaseDay = await pickShowcaseDay(year, month)

  const browser = await chromium.launch()
  for (const theme of ["light", "dark"] as const) {
    const context = await browser.newContext({
      viewport: VIEWPORT,
      deviceScaleFactor: 2,
      colorScheme: theme,
      reducedMotion: "reduce",
      locale: "en-US",
    })
    const page = await context.newPage()
    console.log(`Capturing ${theme} theme`)

    await page.goto(`${BASE_URL}/calendar/${year}/${month}`)
    await capture(page, `calendar-${theme}`)

    await page.locator(`tr[data-day="${showcaseDay}"]`).click()
    await page.getByRole("dialog").waitFor()
    await capture(page, `drawer-${theme}`, { top: false })
    await page.keyboard.press("Escape")

    await page.goto(`${BASE_URL}/statistics/${year}`)
    await capture(page, `statistics-${theme}`)

    await context.close()
  }
  await browser.close()
} finally {
  server.kill("SIGTERM")
  rmSync(dataDir, { recursive: true, force: true })
}
