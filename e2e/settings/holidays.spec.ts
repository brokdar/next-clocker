import { expect, test, type Page } from "@playwright/test"
import {
  addDays,
  bwHolidays,
  calendarRow,
  easterSunday,
  nextSettingsSave,
  restoreDefaultSettings,
  selectState,
  stateSelect,
} from "./helpers"

// The year picker offers currentYear-1 … currentYear+3, and the calendar
// auto-loads holidays for currentYear and currentYear+1. currentYear+2 is
// always offered and never auto-loaded, so only this test touches it (and
// never the read-only reference year 2025).
const YEAR = new Date().getFullYear() + 2

test.afterEach(async ({ page }) => {
  await restoreDefaultSettings(page)
})

async function reloadHolidays(page: Page, year: number) {
  await page.getByRole("tab", { name: "Holidays" }).click()
  await page.getByRole("combobox", { name: "Year to reload" }).click()
  await page.getByRole("option", { name: String(year), exact: true }).click()
  // The reload first flushes the settings (incl. the state), then reloads
  const saved = nextSettingsSave(page)
  await page.getByRole("button", { name: "Reload Holidays" }).click()
  await saved
  await expect(
    page.getByRole("button", { name: "Reload Holidays" })
  ).toBeEnabled()
}

async function expectHoliday(page: Page, day: string, holiday: boolean) {
  const [y, m] = day.split("-")
  await page.goto(`/calendar/${y}/${parseInt(m, 10)}`)
  const control = calendarRow(page, day).getByRole("button", {
    name: /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun) \d{1,2}:/,
  })
  if (holiday) await expect(control).toHaveAccessibleName(/: Holiday$/)
  else await expect(control).toHaveAccessibleName(/: no entry$/)
}

test("federal state persists after a reload", async ({ page }) => {
  await page.goto("/settings")
  await selectState(page, "Bayern")
  await page.reload()
  await expect(stateSelect(page)).toHaveText("Bayern")
})

test("reloading holidays follows the federal state", async ({ page }) => {
  const easter = easterSunday(YEAR)
  const epiphany = `${YEAR}-01-06` // BW only (of BW/BE)
  const corpusChristi = addDays(easter, 60) // BW only
  const allSaints = `${YEAR}-11-01` // BW only
  const womensDay = `${YEAR}-03-08` // BE only
  const goodFriday = addDays(easter, -2) // both

  // Berlin: 10 public holidays (no Epiphany, Corpus Christi, All Saints;
  // adds International Women's Day)
  await page.goto("/settings")
  await selectState(page, "Berlin")
  await reloadHolidays(page, YEAR)
  await expect(
    page.getByText(new RegExp(`Loaded \\d+ holiday\\(s\\) for ${YEAR}`))
  ).toBeVisible()

  await expectHoliday(page, womensDay, true)
  await expectHoliday(page, goodFriday, true)
  await expectHoliday(page, epiphany, false)
  await expectHoliday(page, corpusChristi, false)
  await expectHoliday(page, allSaints, false)

  // Back to Baden-Württemberg: the Berlin holidays are replaced
  await page.goto("/settings")
  await selectState(page, "Baden-Württemberg")
  await reloadHolidays(page, YEAR)
  const expected = new Set(bwHolidays(YEAR))
  await expect(
    page.getByText(`Loaded ${expected.size} holiday(s) for ${YEAR}`)
  ).toBeVisible()

  await expectHoliday(page, epiphany, true)
  await expectHoliday(page, corpusChristi, true)
  await expectHoliday(page, allSaints, true)
  await expectHoliday(page, goodFriday, true)
  await expectHoliday(page, womensDay, false)

  // Every BW holiday of the year is there, and nothing else
  const days: string[] = []
  for (let month = 1; month <= 12; month++) {
    const r = await page.request.get(
      `/api/v1/entries?year=${YEAR}&month=${month}`
    )
    expect(r.ok()).toBe(true)
    const entries = (await r.json()) as { day: string; type: string }[]
    days.push(...entries.filter((e) => e.type === "holiday").map((e) => e.day))
  }
  expect(days.sort()).toEqual([...expected].sort())
})
