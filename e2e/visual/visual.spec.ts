import { expect, test, type Locator, type Page } from "@playwright/test"

// Screenshot regression of the main screens, light and dark. READ-ONLY:
// reference data 2025-01/02 only. Baselines are generated in CI
// (ubuntu-24.04) by the dedicated workflow; snapshot paths come from
// playwright.config.ts.
//
// Time dependence: the reference year never contains "today", so there is no
// today highlight; the settings year picker defaults to the current year and
// is masked.

const THEMES = ["light", "dark"] as const

async function expectTheme(page: Page, theme: (typeof THEMES)[number]) {
  if (theme === "dark")
    await expect(page.locator("html")).toHaveClass(/\bdark\b/)
  else await expect(page.locator("html")).not.toHaveClass(/\bdark\b/)
}

/** Wait until every animation/transition inside `root` has finished. */
async function settle(root: Locator) {
  await root.evaluate((el) =>
    Promise.all(
      el.getAnimations({ subtree: true }).map((a) => a.finished.catch(() => {}))
    )
  )
}

for (const theme of THEMES) {
  test.describe(`${theme} theme`, () => {
    test.use({ colorScheme: theme })

    test("calendar January 2025", async ({ page }) => {
      await page.goto("/calendar/2025/1")
      await expect(page.locator('tr[data-day="2025-01-31"]')).toBeVisible()
      await expectTheme(page, theme)
      await expect(page).toHaveScreenshot(`calendar-2025-01-${theme}.png`, {
        fullPage: true,
      })
    })

    test("entry drawer on 2025-01-08", async ({ page }) => {
      await page.goto("/calendar/2025/1")
      await page
        .getByRole("button", { name: "Open Wednesday, January 8: Work" })
        .click()
      const drawer = page.getByRole("dialog", {
        name: "Wednesday, January 8, 2025",
      })
      await expect(drawer.getByLabel("Note")).toHaveValue("Customer workshop")
      await settle(page.locator("body"))
      await expectTheme(page, theme)
      await expect(page).toHaveScreenshot(`drawer-2025-01-08-${theme}.png`)
    })

    test("statistics 2025", async ({ page }) => {
      await page.goto("/statistics/2025")
      await expect(page.getByRole("main")).toBeVisible()
      await settle(page.locator("body"))
      await expectTheme(page, theme)
      await expect(page).toHaveScreenshot(`statistics-2025-${theme}.png`, {
        fullPage: true,
      })
    })

    test("settings", async ({ page }) => {
      await page.goto("/settings")
      await expect(
        page.getByRole("heading", { name: "Work Hours" })
      ).toBeVisible()
      await expectTheme(page, theme)
      await expect(page).toHaveScreenshot(`settings-${theme}.png`, {
        fullPage: true,
        mask: [page.getByRole("combobox", { name: "Year to reload" })],
      })
    })
  })
}
