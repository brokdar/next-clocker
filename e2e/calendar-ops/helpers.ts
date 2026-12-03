import {
  expect,
  type APIRequestContext,
  type Locator,
  type Page,
} from "@playwright/test"

/**
 * calendar-ops owns fixture month 2025-06. June 1 2025 is a Sunday:
 *
 *   Mon  2  9* 16 23 30      * BW public holidays (seeded):
 *   Tue  3 10  17 24           09 Pfingstmontag, 19 Fronleichnam
 *   Wed  4 11  18 25
 *   Thu  5 12  19* 26        Weekends: 1, 7/8, 14/15, 21/22, 28/29
 *   Fri  6 13  20 27
 *
 * Each test owns its own days and resets them through the REST API first, so
 * tests are independent of order and of --repeat-each.
 */
export const JUNE_URL = "/calendar/2025/6"

export type LogInput = {
  type: "work" | "travel"
  start: string
  end: string
  pause: number
  countsAsWork: boolean
  location: "home" | "office" | "customer" | null
}

export const work = (
  start: string,
  end: string,
  pause: number,
  location: LogInput["location"]
): LogInput => ({
  type: "work",
  start,
  end,
  pause,
  countsAsWork: false,
  location,
})

export const travel = (
  start: string,
  end: string,
  countsAsWork: boolean
): LogInput => ({
  type: "travel",
  start,
  end,
  pause: 0,
  countsAsWork,
  location: null,
})

type EntryType = "work" | "vacation" | "holiday" | "sick" | "flextime"

/** Remove whatever is stored on the given days (missing days are fine). */
export async function clearDays(request: APIRequestContext, days: string[]) {
  for (const day of days) {
    const res = await request.delete(`/api/v1/entries/${day}`)
    expect([204, 404]).toContain(res.status())
  }
}

/** Store an entry, replacing what was on the day. */
export async function putEntry(
  request: APIRequestContext,
  day: string,
  type: EntryType,
  logs: LogInput[] = []
) {
  const res = await request.post(`/api/v1/entries/${day}`, {
    data: { type, logs },
  })
  expect(res.status(), await res.text()).toBe(201)
}

export type StoredEntry = { day: string; type: EntryType; logs: LogInput[] }

/** The stored entry for a day, or null when the day is empty. */
export async function getEntry(
  request: APIRequestContext,
  day: string
): Promise<StoredEntry | null> {
  const res = await request.get(`/api/v1/entries/${day}`)
  if (res.status() === 404) return null
  expect(res.status()).toBe(200)
  return (await res.json()) as StoredEntry
}

/** Compare stored logs with the expected ones, ignoring ids and order. */
export function logsOf(entry: StoredEntry | null): LogInput[] {
  if (!entry) return []
  return entry.logs
    .map(({ type, start, end, pause, countsAsWork, location }) => ({
      type,
      start,
      end,
      pause,
      countsAsWork,
      location,
    }))
    .sort((a, b) => a.start.localeCompare(b.start))
}

export function row(page: Page, day: string): Locator {
  return page.locator(`tr[data-day="${day}"]`)
}

/** The row's date control: holds keyboard focus, named "<Wkd> <d>: <type>", e.g. "Mon 2: Work". */
export function dayControl(page: Page, day: string): Locator {
  return row(page, day).getByRole("button", {
    name: /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun) \d{1,2}:/,
  })
}

export async function openJune(page: Page) {
  await page.goto(JUNE_URL)
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("June 2025")
}

/**
 * Focus a day's row by keyboard. The roving tabindex moving onto the row is
 * done by React, so this also proves the table is hydrated and its key and
 * drag handlers are live.
 */
export async function focusDay(page: Page, day: string) {
  const control = dayControl(page, day)
  await control.focus()
  await expect(control).toBeFocused()
  await expect(control).toHaveAttribute("tabindex", "0")
}

export function toast(page: Page, text: string): Locator {
  return page.locator("[data-sonner-toast]").filter({ hasText: text })
}

/** Native HTML5 drag of one row onto another; `copy` holds Ctrl. */
export async function dragDay(
  page: Page,
  source: string,
  target: string,
  { copy = false }: { copy?: boolean } = {}
) {
  if (copy) await page.keyboard.down("Control")
  await row(page, source).dragTo(row(page, target))
  if (copy) await page.keyboard.up("Control")
}
