import { expect, test } from "@playwright/test"

// Read-only: only navigates. Uses reference months 2025-01/02 and the empty
// months 2025-10..12 (see e2e/fixtures/data.ts).

test.describe("section navigation", () => {
  test("calendar is the current section on a month page", async ({ page }) => {
    await page.goto("/calendar/2025/2")
    const sections = page.getByRole("navigation", { name: "Sections" })

    const calendar = sections.getByRole("link", { name: "Calendar" })
    const statistics = sections.getByRole("link", { name: "Statistics" })
    const settings = sections.getByRole("link", { name: "Settings" })

    await expect(calendar).toHaveAttribute("aria-current", "page")
    await expect(statistics).not.toHaveAttribute("aria-current")
    await expect(settings).not.toHaveAttribute("aria-current")

    // The current section links to the page you're on, never away from it
    await expect(calendar).toHaveAttribute("href", "/calendar/2025/2")
    // Statistics opens the year of the month being viewed
    await expect(statistics).toHaveAttribute("href", "/statistics/2025")
    await expect(settings).toHaveAttribute("href", "/settings")
  })

  test("moves between calendar, statistics and settings", async ({ page }) => {
    await page.goto("/calendar/2025/1")
    const sections = page.getByRole("navigation", { name: "Sections" })

    await sections.getByRole("link", { name: "Statistics" }).click()
    await expect(page).toHaveURL("/statistics/2025")
    await expect(page).toHaveTitle("Statistics 2025 — Clocker")
    await expect(
      sections.getByRole("link", { name: "Statistics" })
    ).toHaveAttribute("aria-current", "page")
    await expect(
      sections.getByRole("link", { name: "Calendar" })
    ).not.toHaveAttribute("aria-current")
    await expect(
      sections.getByRole("link", { name: "Statistics" })
    ).toHaveAttribute("href", "/statistics/2025")

    await sections.getByRole("link", { name: "Settings" }).click()
    await expect(page).toHaveURL("/settings")
    await expect(page).toHaveTitle("Settings — Clocker")
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Settings")
    await expect(
      sections.getByRole("link", { name: "Settings" })
    ).toHaveAttribute("aria-current", "page")
    await expect(
      sections.getByRole("link", { name: "Statistics" })
    ).not.toHaveAttribute("aria-current")

    // Outside a calendar page, Calendar goes to /calendar → current month
    await expect(
      sections.getByRole("link", { name: "Calendar" })
    ).toHaveAttribute("href", "/calendar")
    await sections.getByRole("link", { name: "Calendar" }).click()
    await expect(page).toHaveURL(/\/calendar\/\d{4}\/([1-9]|1[0-2])$/)
    await expect(
      sections.getByRole("link", { name: "Calendar" })
    ).toHaveAttribute("aria-current", "page")
  })

  test("logo links to the calendar", async ({ page }) => {
    await page.goto("/settings")
    await page.getByRole("link", { name: "Clocker", exact: true }).click()
    await expect(page).toHaveURL(/\/calendar\/\d{4}\/([1-9]|1[0-2])$/)
  })
})

test.describe("month navigation", () => {
  test("previous and next month", async ({ page }) => {
    await page.goto("/calendar/2025/2")
    const heading = page.getByRole("heading", { level: 1 })
    await expect(heading).toHaveText("February 2025")

    await page.getByRole("link", { name: "Previous month" }).click()
    await expect(page).toHaveURL("/calendar/2025/1")
    await expect(heading).toHaveText("January 2025")
    await expect(page).toHaveTitle("January 2025 — Clocker")

    await page.getByRole("link", { name: "Next month" }).click()
    await expect(page).toHaveURL("/calendar/2025/2")
    await expect(heading).toHaveText("February 2025")

    await page.getByRole("link", { name: "Next month" }).click()
    await expect(page).toHaveURL("/calendar/2025/3")
    await expect(heading).toHaveText("March 2025")
  })

  test("next month rolls December over into January", async ({ page }) => {
    await page.goto("/calendar/2025/11")
    await page.getByRole("link", { name: "Next month" }).click()
    await expect(page).toHaveURL("/calendar/2025/12")
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "December 2025"
    )

    await page.getByRole("link", { name: "Next month" }).click()
    await expect(page).toHaveURL("/calendar/2026/1")
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "January 2026"
    )
    await expect(page).toHaveTitle("January 2026 — Clocker")

    await page.getByRole("link", { name: "Previous month" }).click()
    await expect(page).toHaveURL("/calendar/2025/12")
  })

  test("previous month rolls January back into December", async ({ page }) => {
    await page.goto("/calendar/2025/1")
    await page.getByRole("link", { name: "Previous month" }).click()
    await expect(page).toHaveURL("/calendar/2024/12")
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "December 2024"
    )
  })

  test("month view lists every day of the month", async ({ page }) => {
    // October 2025 has 31 days, February 2025 has 28 (not a leap year)
    await page.goto("/calendar/2025/10")
    await expect(page.locator("tbody tr")).toHaveCount(31)
    await page.goto("/calendar/2025/2")
    await expect(page.locator("tbody tr")).toHaveCount(28)
  })
})

test.describe("year navigation", () => {
  test("previous and next year on statistics", async ({ page }) => {
    await page.goto("/statistics/2025")
    const heading = page.getByRole("heading", { level: 1 })
    await expect(heading).toHaveText("2025")

    await page.getByRole("link", { name: "Next year" }).click()
    await expect(page).toHaveURL("/statistics/2026")
    await expect(heading).toHaveText("2026")
    await expect(page).toHaveTitle("Statistics 2026 — Clocker")

    await page.getByRole("link", { name: "Previous year" }).click()
    await expect(page).toHaveURL("/statistics/2025")
    await page.getByRole("link", { name: "Previous year" }).click()
    await expect(page).toHaveURL("/statistics/2024")
    await expect(heading).toHaveText("2024")
  })

  test("month and year controls only show on their own pages", async ({
    page,
  }) => {
    await page.goto("/statistics/2025")
    await expect(page.getByRole("link", { name: "Next month" })).toHaveCount(0)
    await expect(page.getByRole("link", { name: "Go to today" })).toHaveCount(0)

    await page.goto("/calendar/2025/1")
    await expect(page.getByRole("link", { name: "Next year" })).toHaveCount(0)

    await page.goto("/settings")
    await expect(page.getByRole("link", { name: "Next month" })).toHaveCount(0)
    await expect(page.getByRole("link", { name: "Next year" })).toHaveCount(0)
  })
})

test.describe("go to today", () => {
  test("jumps to the current month with the day selected", async ({ page }) => {
    await page.goto("/calendar/2025/1")
    const today = page.getByRole("link", { name: "Go to today" })
    const href = await today.getAttribute("href")
    const match = href?.match(
      /^\/calendar\/(\d{4})\/([1-9]|1[0-2])\?day=(\d{4})-(\d{2})-(\d{2})$/
    )
    expect(match, `unexpected today link ${href}`).toBeTruthy()
    const [, year, month, dayYear, dayMonth] = match!
    // The ?day= parameter lies in the month the link opens
    expect(dayYear).toBe(year)
    expect(Number(dayMonth)).toBe(Number(month))

    await today.click()
    await expect(page).toHaveURL(href!)
    await expect(
      page.locator(`tr[data-day="${href!.split("=")[1]}"]`)
    ).toBeVisible()
  })
})

test.describe("report downloads", () => {
  test("monthly report link points at the viewed month", async ({
    page,
    request,
  }) => {
    await page.goto("/calendar/2025/2")
    const link = page.getByRole("link", { name: "Download monthly report" })
    await expect(link).toHaveAttribute("href", "/api/reports/monthly/2025/2")
    await expect(link).toHaveAttribute("download")
    await expect(
      page.getByRole("link", { name: "Download yearly report" })
    ).toHaveCount(0)

    await page.getByRole("link", { name: "Next month" }).click()
    await expect(page).toHaveURL("/calendar/2025/3")
    await expect(link).toHaveAttribute("href", "/api/reports/monthly/2025/3")

    const res = await request.get("/api/reports/monthly/2025/2")
    expect(res.status()).toBe(200)
    expect(res.headers()["content-type"]).toBe("application/pdf")
  })

  test("yearly report link points at the viewed year", async ({
    page,
    request,
  }) => {
    await page.goto("/statistics/2025")
    const link = page.getByRole("link", { name: "Download yearly report" })
    await expect(link).toHaveAttribute("href", "/api/reports/yearly/2025")
    await expect(link).toHaveAttribute("download")
    await expect(
      page.getByRole("link", { name: "Download monthly report" })
    ).toHaveCount(0)

    await page.getByRole("link", { name: "Previous year" }).click()
    await expect(page).toHaveURL("/statistics/2024")
    await expect(link).toHaveAttribute("href", "/api/reports/yearly/2024")

    const res = await request.get("/api/reports/yearly/2025")
    expect(res.status()).toBe(200)
    expect(res.headers()["content-type"]).toBe("application/pdf")
  })

  test("settings has no report download", async ({ page }) => {
    await page.goto("/settings")
    await expect(page.getByRole("link", { name: /^Download/ })).toHaveCount(0)
  })
})

test.describe("skip to content", () => {
  test("is the first tab stop and moves focus past the header", async ({
    page,
  }) => {
    await page.goto("/calendar/2025/1")
    const skip = page.getByRole("link", { name: "Skip to content" })
    await expect(skip).toHaveAttribute("href", "#main-content")
    await expect(page.locator("#main-content")).toHaveRole("main")

    await page.keyboard.press("Tab")
    await expect(skip).toBeFocused()
    await expect(skip).toBeInViewport()

    await page.keyboard.press("Enter")
    await expect(page).toHaveURL(/#main-content$/)
    // The next Tab lands inside <main>, not on a header control
    await page.keyboard.press("Tab")
    await expect(page.locator("#main-content :focus")).toHaveCount(1)
  })
})
