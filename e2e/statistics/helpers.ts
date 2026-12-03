import type { Locator, Page } from "@playwright/test"

/**
 * Independent re-implementation of the UI's duration format
 * (`formatMinutes` in lib/services/display.ts): zero-padded "HH:MM", a
 * leading "-" for negative values, "+" added by balance displays.
 */
export function signed(minutes: number): string {
  const abs = Math.abs(minutes)
  const h = String(Math.floor(abs / 60)).padStart(2, "0")
  const m = String(abs % 60).padStart(2, "0")
  const sign = minutes > 0 ? "+" : minutes < 0 ? "-" : ""
  return `${sign}${h}:${m}`
}

/** A card on the statistics page, found by its heading. */
export function card(page: Page, heading: string): Locator {
  return page
    .locator('[data-slot="card"]')
    .filter({ has: page.getByRole("heading", { name: heading, exact: true }) })
}

/** One month of the year calendar (section labelled by its month header). */
export function miniMonth(page: Page, month: string): Locator {
  return page.getByRole("region", { name: month, exact: true })
}

/** Cell texts of a row in the "Monthly Breakdown" table. */
export function breakdownRow(page: Page, firstCell: string): Locator {
  return card(page, "Monthly Breakdown")
    .getByRole("row")
    .filter({ has: page.getByRole("cell", { name: firstCell, exact: true }) })
}
