import { expect, test, type Page } from "@playwright/test"

// Read-only: nothing is saved. The OS colour scheme is pinned to light so the
// "system" default theme is deterministic.
test.use({ colorScheme: "light" })

const html = (page: Page) => page.locator("html")

test.describe("theme", () => {
  test("toggle button switches to dark and it survives a reload", async ({
    page,
  }) => {
    await page.goto("/calendar/2025/1")
    await expect(html(page)).not.toHaveClass(/\bdark\b/)

    await page.getByRole("button", { name: "Toggle dark mode" }).click()
    await expect(html(page)).toHaveClass(/\bdark\b/)

    await page.reload()
    await expect(html(page)).toHaveClass(/\bdark\b/)

    // Persists across pages too
    await page.goto("/settings")
    await expect(html(page)).toHaveClass(/\bdark\b/)

    await page.getByRole("button", { name: "Toggle dark mode" }).click()
    await expect(html(page)).not.toHaveClass(/\bdark\b/)
    await page.reload()
    await expect(html(page)).not.toHaveClass(/\bdark\b/)
  })

  test("the d shortcut toggles the theme", async ({ page }) => {
    await page.goto("/calendar/2025/2")
    await expect(html(page)).not.toHaveClass(/\bdark\b/)

    await page.keyboard.press("d")
    await expect(html(page)).toHaveClass(/\bdark\b/)

    await page.reload()
    await expect(html(page)).toHaveClass(/\bdark\b/)

    await page.keyboard.press("d")
    await expect(html(page)).not.toHaveClass(/\bdark\b/)
  })

  test("d with a modifier (Alt+D) does not toggle the theme", async ({
    page,
  }) => {
    await page.goto("/statistics/2025")
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("2025")
    await page.keyboard.press("Alt+d")
    // Prove the handler is live by toggling afterwards with a plain d
    await page.keyboard.press("d")
    await expect(html(page)).toHaveClass(/\bdark\b/)
  })
})

test.describe("keyboard shortcut help", () => {
  test("? opens the help dialog and Escape closes it", async ({ page }) => {
    await page.goto("/calendar/2025/1")
    const dialog = page.getByRole("dialog", { name: "Keyboard shortcuts" })
    await expect(dialog).toBeHidden()

    await page.keyboard.press("?")
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole("row")).toHaveCount(12)
    await expect(
      dialog.getByRole("row", { name: "D Toggle dark / light mode" })
    ).toBeVisible()
    await expect(
      dialog.getByRole("row", { name: "? Show this help" })
    ).toBeVisible()

    await page.keyboard.press("Escape")
    await expect(dialog).toBeHidden()
  })

  test("the help button opens the same dialog", async ({ page }) => {
    await page.goto("/settings")
    const dialog = page.getByRole("dialog", { name: "Keyboard shortcuts" })
    await page.getByRole("button", { name: "Keyboard shortcuts" }).click()
    await expect(dialog).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(dialog).toBeHidden()
  })

  test("closing the help dialog returns focus to the help button", async ({
    page,
  }) => {
    test.fixme(
      true,
      "App bug: KeyboardShortcutHelp opens the Dialog from a plain onClick " +
        "button, not a DialogTrigger, so Radix has no trigger to restore " +
        "focus to and focus falls back to <body> (WCAG 2.4.3)"
    )
    await page.goto("/settings")
    const button = page.getByRole("button", { name: "Keyboard shortcuts" })
    await button.focus()
    await page.keyboard.press("Enter")
    const dialog = page.getByRole("dialog", { name: "Keyboard shortcuts" })
    await expect(dialog).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(dialog).toBeHidden()
    await expect(button).toBeFocused()
  })
})

test.describe("shortcuts while typing", () => {
  test("d and ? are ignored inside a settings input", async ({ page }) => {
    await page.goto("/settings")
    const input = page.locator("#minRestPeriod")
    await input.focus()
    await expect(input).toBeFocused()

    await page.keyboard.press("d")
    await page.keyboard.press("?")

    await expect(html(page)).not.toHaveClass(/\bdark\b/)
    await expect(
      page.getByRole("dialog", { name: "Keyboard shortcuts" })
    ).toHaveCount(0)
    await expect(input).toBeFocused()

    // Sanity check: the same keys work once focus leaves the input
    await input.blur()
    await page.keyboard.press("d")
    await expect(html(page)).toHaveClass(/\bdark\b/)
  })

  test("d and ? are typed into the entry note, not handled", async ({
    page,
  }) => {
    // 2025-10-15 is an empty Wednesday; the drawer is closed without saving
    await page.goto("/calendar/2025/10")
    await page
      .getByRole("button", { name: "Open Wednesday, October 15: no entry" })
      .click()
    const drawer = page.getByRole("dialog", {
      name: "Wednesday, October 15, 2025",
    })
    await expect(drawer).toBeVisible()

    const note = drawer.getByLabel("Note")
    await note.click()
    await page.keyboard.type("d?d")
    await expect(note).toHaveValue("d?d")

    await expect(html(page)).not.toHaveClass(/\bdark\b/)
    await expect(
      page.getByRole("dialog", { name: "Keyboard shortcuts" })
    ).toHaveCount(0)
  })
})
