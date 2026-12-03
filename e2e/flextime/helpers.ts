import type { Locator, Page } from "@playwright/test"

/**
 * Independent re-implementation of the UI's duration format
 * (`formatMinutes` in lib/services/display.ts): zero-padded "HH:MM", a
 * leading "-" for negative values. Kept separate on purpose so a change to
 * the app's formatter is caught instead of echoed.
 */
export function hhmm(minutes: number): string {
  const abs = Math.abs(minutes)
  const h = String(Math.floor(abs / 60)).padStart(2, "0")
  const m = String(abs % 60).padStart(2, "0")
  return `${minutes < 0 ? "-" : ""}${h}:${m}`
}

/** Balances carry an explicit "+" when positive; zero has no sign. */
export function signed(minutes: number): string {
  return `${minutes > 0 ? "+" : ""}${hhmm(minutes)}`
}

/** The calendar table row of one day. */
export function dayRow(page: Page, day: string): Locator {
  return page.locator(`tr[data-day="${day}"]`)
}

/** Columns: Date, Type, Location, Duration, Flextime, Note */
export function durationCell(page: Page, day: string): Locator {
  return dayRow(page, day).getByRole("cell").nth(3)
}

export function flextimeCell(page: Page, day: string): Locator {
  return dayRow(page, day).getByRole("cell").nth(4)
}

/** Value of a labelled metric inside the "Monthly summary" section. */
export function summaryMetric(page: Page, label: string): Locator {
  return page
    .getByRole("region", { name: "Monthly summary" })
    .getByText(label, { exact: true })
    .locator("xpath=following-sibling::p")
}
