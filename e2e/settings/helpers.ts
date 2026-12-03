import { expect, type APIRequestContext, type Page } from "@playwright/test"
import { DEFAULT_SETTINGS, type EntryInput } from "@/lib/types"

/**
 * Numeric settings fields as rendered by components/settings/*: "hm" fields
 * are an hours + minutes spinbutton pair, "m" fields a single minutes box.
 */
export const FIELDS = {
  standardWorkMinutes: { label: "Standard work day", mode: "hm" },
  maxWorkMinutes: { label: "Maximum work day", mode: "hm" },
  minBreakThreshold: { label: "Short day rule: after work of", mode: "hm" },
  minBreakDuration: { label: "Short day rule: minimum break", mode: "m" },
  maxBreakThreshold: { label: "Long day rule: after work of", mode: "hm" },
  maxBreakDuration: { label: "Long day rule: minimum break", mode: "m" },
  minRestPeriod: { label: "Minimum rest period", mode: "hm" },
  defaultPauseMinutes: { label: "Default pause", mode: "m" },
} as const

export type NumericSetting = keyof typeof FIELDS

export function hoursBox(page: Page, key: NumericSetting) {
  return page.getByRole("spinbutton", {
    name: `${FIELDS[key].label}, hours`,
    exact: true,
  })
}

export function minutesBox(page: Page, key: NumericSetting) {
  return page.getByRole("spinbutton", {
    name: `${FIELDS[key].label}, minutes`,
    exact: true,
  })
}

export function saveIndicator(page: Page) {
  // The settings form's own live region (SaveIndicator), not the toaster
  return page.getByRole("status").filter({ hasText: /Sav|Failed/ })
}

/**
 * Resolves once the debounced settings save (a server action POST to
 * /settings) has answered. Register it before the edit that triggers it.
 */
export function nextSettingsSave(page: Page) {
  return page.waitForResponse(
    (res) =>
      res.request().method() === "POST" &&
      res.request().headers()["next-action"] !== undefined &&
      new URL(res.url()).pathname === "/settings"
  )
}

/** Type a value into one spinbutton and wait for the resulting save. */
export async function fillAndSave(
  page: Page,
  box: ReturnType<Page["getByRole"]>,
  value: number
) {
  const saved = nextSettingsSave(page)
  await box.fill(String(value))
  await saved
}

/** Set a numeric setting (in minutes) through the form, one save per box. */
export async function setSetting(
  page: Page,
  key: NumericSetting,
  minutes: number
) {
  if (FIELDS[key].mode === "m") {
    if ((await minutesBox(page, key).inputValue()) !== String(minutes)) {
      await fillAndSave(page, minutesBox(page, key), minutes)
    }
    return
  }
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if ((await hoursBox(page, key).inputValue()) !== String(h)) {
    await fillAndSave(page, hoursBox(page, key), h)
  }
  if ((await minutesBox(page, key).inputValue()) !== String(m)) {
    await fillAndSave(page, minutesBox(page, key), m)
  }
}

export async function expectSetting(
  page: Page,
  key: NumericSetting,
  minutes: number
) {
  if (FIELDS[key].mode === "m") {
    await expect(minutesBox(page, key)).toHaveValue(String(minutes))
    return
  }
  await expect(hoursBox(page, key)).toHaveValue(
    String(Math.floor(minutes / 60))
  )
  await expect(minutesBox(page, key)).toHaveValue(String(minutes % 60))
}

export function stateSelect(page: Page) {
  return page.getByRole("combobox", { name: "Federal state" })
}

export async function selectState(page: Page, name: string) {
  const saved = nextSettingsSave(page)
  await stateSelect(page).click()
  await page.getByRole("option", { name, exact: true }).click()
  await saved
  await expect(stateSelect(page)).toHaveText(name)
}

/**
 * Put every setting back to DEFAULT_SETTINGS (state BW) through the UI, so
 * tests don't depend on each other. Each save sends the whole form, so the
 * last save carries the defaults; the reload at the end proves they stuck.
 */
export async function restoreDefaultSettings(page: Page) {
  await page.goto("/settings")
  await expect(hoursBox(page, "standardWorkMinutes")).toBeVisible()
  const keys = Object.keys(FIELDS) as NumericSetting[]
  for (const key of keys) {
    await setSetting(page, key, DEFAULT_SETTINGS[key])
  }
  if ((await stateSelect(page).textContent())?.trim() !== "Baden-Württemberg") {
    await selectState(page, "Baden-Württemberg")
  }
  await page.reload()
  for (const key of keys) {
    await expectSetting(page, key, DEFAULT_SETTINGS[key])
  }
  await expect(stateSelect(page)).toHaveText("Baden-Württemberg")
}

/** Create or overwrite a day through the REST API (upsert). */
export async function putEntry(request: APIRequestContext, entry: EntryInput) {
  const res = await request.post(`/api/v1/entries/${entry.day}`, {
    data: { type: entry.type, logs: entry.logs },
  })
  expect(res.status(), await res.text()).toBe(201)
}

export function calendarRow(page: Page, day: string) {
  return page.locator(`tr[data-day="${day}"]`)
}

/** Easter Sunday (Gregorian, anonymous algorithm) as a UTC date. */
export function easterSunday(year: number): Date {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31)
  const day = ((h + l - 7 * m + 114) % 31) + 1
  return new Date(Date.UTC(year, month - 1, day))
}

export function addDays(date: Date, days: number): string {
  const d = new Date(date.getTime() + days * 86_400_000)
  return d.toISOString().slice(0, 10)
}

/**
 * Public holidays of Baden-Württemberg, derived from the rules (not from the
 * app's date-holidays dependency).
 */
export function bwHolidays(year: number): string[] {
  const easter = easterSunday(year)
  return [
    `${year}-01-01`, // Neujahr
    `${year}-01-06`, // Heilige Drei Könige
    addDays(easter, -2), // Karfreitag
    addDays(easter, 1), // Ostermontag
    `${year}-05-01`, // Tag der Arbeit
    addDays(easter, 39), // Christi Himmelfahrt
    addDays(easter, 50), // Pfingstmontag
    addDays(easter, 60), // Fronleichnam
    `${year}-10-03`, // Tag der Deutschen Einheit
    `${year}-11-01`, // Allerheiligen
    `${year}-12-25`,
    `${year}-12-26`,
  ]
}
