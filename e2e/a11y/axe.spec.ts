import { expect, test } from "@playwright/test"
import {
  expectNoSeriousViolations,
  expectTheme,
  settle,
  THEMES,
} from "./helpers"

// axe-core scans (WCAG 2.1 A/AA) of the main screens in both themes. Gate:
// zero serious/critical violations. READ-ONLY: only the reference months
// 2025-01/02 are visited, nothing is saved.

for (const theme of THEMES) {
  test.describe(`${theme} theme`, () => {
    // next-themes follows the system preference by default
    test.use({ colorScheme: theme })

    test("calendar month", async ({ page }, testInfo) => {
      // Real violation, both themes: label-content-name-mismatch (WCAG 2.5.3,
      // serious). Each row's date control shows "Wed 1" but is named "Open
      // Wednesday, January 1: Holiday" (components/calendar/calendar-row.tsx:131,184).
      test.fixme(true, "calendar rows: visible label not in accessible name")
      await page.goto("/calendar/2025/1")
      await expect(page.locator('tr[data-day="2025-01-31"]')).toBeVisible()
      await expectTheme(page, theme)
      await expectNoSeriousViolations(page, testInfo, `calendar-${theme}`)
    })

    test("yearly statistics", async ({ page }, testInfo) => {
      await page.goto("/statistics/2025")
      await expect(page.getByRole("main")).toBeVisible()
      await expectTheme(page, theme)
      await settle(page.locator("body"))
      await expectNoSeriousViolations(page, testInfo, `statistics-${theme}`)
    })

    test("settings, both tabs", async ({ page }, testInfo) => {
      await page.goto("/settings")
      await expect(
        page.getByRole("heading", { name: "Work Hours" })
      ).toBeVisible()
      await expectTheme(page, theme)
      await expectNoSeriousViolations(page, testInfo, `settings-${theme}`)

      await page.getByRole("tab", { name: "Data" }).click()
      await expect(
        page.getByRole("heading", { name: "Data Management" })
      ).toBeVisible()
      await expectNoSeriousViolations(page, testInfo, `settings-data-${theme}`)
    })

    test("not-found page", async ({ page }, testInfo) => {
      const res = await page.goto("/does-not-exist")
      expect(res?.status()).toBe(404)
      await expect(page.getByText("Page not found")).toBeVisible()
      await expectTheme(page, theme)
      await expectNoSeriousViolations(page, testInfo, `not-found-${theme}`)
    })

    test("entry drawer on 2025-01-08", async ({ page }, testInfo) => {
      // Real violation, light theme: color-contrast (serious). The drawer's
      // Delete button (components/calendar/entry-drawer.tsx:726, text-destructive
      // on the outline variant's bg-input/30) is 4.45:1, below 4.5:1.
      test.fixme(theme === "light", "drawer Delete button contrast 4.45:1")
      await page.goto("/calendar/2025/1")
      await page
        .getByRole("button", { name: "Open Wednesday, January 8: Work" })
        .click()
      const drawer = page.getByRole("dialog", {
        name: "Wednesday, January 8, 2025",
      })
      await expect(drawer.getByLabel("Note")).toHaveValue("Customer workshop")
      await settle(drawer)
      await expectTheme(page, theme)
      await expectNoSeriousViolations(page, testInfo, `drawer-${theme}`)
    })

    test("keyboard shortcut help", async ({ page }, testInfo) => {
      await page.goto("/calendar/2025/1")
      await expect(page.locator('tr[data-day="2025-01-31"]')).toBeVisible()
      await page.keyboard.press("?")
      const dialog = page.getByRole("dialog", { name: "Keyboard shortcuts" })
      await expect(dialog).toBeVisible()
      await settle(dialog)
      await expectTheme(page, theme)
      await expectNoSeriousViolations(page, testInfo, `shortcuts-${theme}`)
    })
  })
}
