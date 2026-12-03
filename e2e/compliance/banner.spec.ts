import type { Page } from "@playwright/test"
import { dayButton, expect, openDay, seedEntry, test } from "./helpers"

// The banner lists every violation of the month (computed on the server from
// the stored entries). Every test in this chunk cleans up its days, so the
// month holds only the violations a test creates itself.

function banner(page: Page) {
  return page.getByRole("region", { name: "Compliance issues" })
}

function summaryViolations(page: Page) {
  return page
    .getByRole("region", { name: "Monthly summary" })
    .getByText("Violations", { exact: true })
    .locator("..")
    .getByRole("paragraph")
}

test("no banner when the month has no violations", async ({ page }) => {
  await page.goto("/calendar/2025/4")
  await expect(page.getByRole("table")).toBeVisible()
  await expect(banner(page)).toBeHidden()
  await expect(
    page
      .getByRole("region", { name: "Monthly summary" })
      .getByText("Violations", { exact: true })
  ).toBeHidden()
})

test("lists, counts and flags every violation of the month", async ({
  page,
  request,
  claimDays,
}) => {
  await claimDays("2025-04-24", "2025-04-25", "2025-04-29")
  // 07:00–18:00 − 45 = 615 min → max hours only
  await seedEntry(request, "2025-04-24", "work", [
    { start: "07:00", end: "18:00", pause: 45 },
  ])
  // 08:00–15:00 − 0 = 420 min → break only (30 min needed after 6h)
  await seedEntry(request, "2025-04-25", "work", [
    { start: "08:00", end: "15:00", pause: 0 },
  ])
  // 07:00–18:00 − 30 = 630 min → max hours and break (45 min after 9h)
  await seedEntry(request, "2025-04-29", "work", [
    { start: "07:00", end: "18:00", pause: 30 },
  ])
  await page.goto("/calendar/2025/4")

  const toggle = banner(page).getByRole("button", {
    name: "4 compliance issues",
  })
  await expect(toggle).toHaveAttribute("aria-expanded", "false")
  await expect(banner(page).getByRole("listitem")).toHaveCount(0)

  await toggle.click()
  await expect(toggle).toHaveAttribute("aria-expanded", "true")
  await expect(banner(page).getByRole("listitem")).toHaveText([
    "2025-04-24 — Max work hours exceeded",
    "2025-04-25 — Insufficient break time",
    "2025-04-29 — Max work hours exceeded",
    "2025-04-29 — Insufficient break time",
  ])

  await expect(summaryViolations(page)).toHaveText("4")

  for (const day of ["2025-04-24", "2025-04-25", "2025-04-29"]) {
    await expect(dayButton(page, day)).toHaveAccessibleName(
      /, compliance issue$/
    )
  }
  await expect(dayButton(page, "2025-04-28")).toHaveAccessibleName(
    "Open Monday, April 28: no entry"
  )

  await toggle.click()
  await expect(banner(page).getByRole("listitem")).toHaveCount(0)
})

test("the banner goes away once the violating day is deleted", async ({
  page,
  request,
  claimDays,
}) => {
  await claimDays("2025-04-30")
  // 08:00–14:00 − 0 = 360 min → break violation
  await seedEntry(request, "2025-04-30", "work", [
    { start: "08:00", end: "14:00", pause: 0 },
  ])
  await page.goto("/calendar/2025/4")
  await expect(
    banner(page).getByRole("button", { name: "1 compliance issue" })
  ).toBeVisible()
  await expect(summaryViolations(page)).toHaveText("1")

  const drawer = await openDay(page, "2025-04-30")
  await drawer.getByRole("button", { name: "Delete" }).click()
  await page
    .getByRole("alertdialog", { name: "Delete entry?" })
    .getByRole("button", { name: "Delete" })
    .click()
  await expect(drawer).toBeHidden()

  await expect(banner(page)).toBeHidden()
  await page.reload()
  await expect(banner(page)).toBeHidden()
})

// BUG: the month view checks the 11h rest period against the previous *stored
// entry* rather than the previous calendar day (lib/services/statistics.ts,
// calculateStatistics: `previousEntry = entry`), and _checkRestPeriod always
// assumes one midnight in between. A Friday that ends late followed by an
// early Monday is flagged although ~57h of rest lie between them. The drawer
// (getEntryForDrawer, previous calendar day) reports nothing for the same day.
test.fixme("rest period is only checked between consecutive days", async ({
  page,
  request,
  claimDays,
}) => {
  await claimDays("2025-04-11", "2025-04-14")
  // Friday 12:00–22:00 − 45 = 555 min; Monday 07:00–15:30 − 30 = 480 min
  await seedEntry(request, "2025-04-11", "work", [
    { start: "12:00", end: "22:00", pause: 45 },
  ])
  await seedEntry(request, "2025-04-14", "work", [
    { start: "07:00", end: "15:30", pause: 30 },
  ])
  await page.goto("/calendar/2025/4")

  // The drawer agrees there is nothing to confirm…
  const drawer = await openDay(page, "2025-04-14")
  await expect(drawer.getByRole("checkbox")).toHaveCount(0)
  await page.keyboard.press("Escape")

  // …so the month view must not flag the day either
  await expect(dayButton(page, "2025-04-14")).toHaveAccessibleName(
    "Open Monday, April 14: Work"
  )
  await expect(banner(page)).toBeHidden()
})
