import type { Locator, Page } from "@playwright/test"
import {
  addLog,
  dayButton,
  expect,
  fillExpandedLog,
  logRows,
  openDay,
  rowCells,
  saveDrawer,
  selectOption,
  test,
} from "./helpers"

// The drawer doesn't validate on the client: the server action runs the Zod
// schema (lib/schemas.ts) plus validateTimeLogs and the first issue comes
// back as an error toast. The drawer stays open and nothing is stored.

test.beforeEach(async ({ page }) => {
  await page.goto("/calendar/2025/3")
})

async function expectRejected(page: Page, drawer: Locator, message: string) {
  await drawer.getByRole("button", { name: "Save", exact: true }).click()
  await expect(page.getByText(message, { exact: true })).toBeVisible()
  await expect(drawer).toBeVisible()
}

async function expectNoEntry(page: Page, day: string, name: string) {
  await page.reload()
  await expect(dayButton(page, day)).toHaveAccessibleName(name)
}

test("rejects a log that ends before it starts", async ({
  page,
  claimDays,
}) => {
  await claimDays("2025-03-24")
  await page.reload()

  const drawer = await openDay(page, "2025-03-24")
  await addLog(drawer, { start: "17:00", end: "08:00", pause: 0 })
  await expectRejected(page, drawer, "Start time must be before end time")

  await expectNoEntry(page, "2025-03-24", "Open Monday, March 24: no entry")
})

test("rejects a log that ends when it starts", async ({ page, claimDays }) => {
  await claimDays("2025-03-08")
  await page.reload()

  // The schema requires start to be strictly before end
  const drawer = await openDay(page, "2025-03-08")
  await addLog(drawer, { start: "09:00", end: "09:00", pause: 0 })
  await expectRejected(page, drawer, "Start time must be before end time")

  await expectNoEntry(page, "2025-03-08", "Open Saturday, March 8: no entry")
})

test("pause may fill the log but not exceed it", async ({
  page,
  claimDays,
}) => {
  await claimDays("2025-03-25")
  await page.reload()

  const drawer = await openDay(page, "2025-03-25")
  // 08:00–09:00 is 60 min: a 61 min pause is too long
  await addLog(drawer, { start: "08:00", end: "09:00", pause: 61 })
  await expectRejected(page, drawer, "Pause cannot exceed the log duration")

  // Negative input is clamped to 0 by the field
  await fillExpandedLog(drawer, { pause: -15 })
  await expect(drawer.getByLabel("Pause (min)")).toHaveValue("0")

  // Exactly the log duration is allowed: 60 − 60 = 0 min worked
  await fillExpandedLog(drawer, { pause: 60 })
  await saveDrawer(page, drawer, "Saved Tue 25 Mar")

  await page.reload()
  const cells = rowCells(page, "2025-03-25")
  await expect(cells.duration).toHaveText("00:00")
  await expect(cells.flextime).toHaveText("-08:00")
})

test("only work logs may be open-ended", async ({ page, claimDays }) => {
  await claimDays("2025-03-26")
  await page.reload()

  const drawer = await openDay(page, "2025-03-26")
  await addLog(drawer, { start: "08:00", end: null, pause: 0 })
  // Switching an open log to travel fills in 17:00 as its end
  await selectOption(drawer, "Log 1 type", "Travel")
  await expect(drawer.getByLabel("End", { exact: true })).toHaveValue("17:00")

  await fillExpandedLog(drawer, { end: null })
  await expectRejected(
    page,
    drawer,
    "Only work logs can be open-ended (no end time)"
  )

  await expectNoEntry(page, "2025-03-26", "Open Wednesday, March 26: no entry")
})

test("allows one open-ended work log, but not two", async ({
  page,
  claimDays,
}) => {
  await claimDays("2025-03-27")
  await page.reload()

  const drawer = await openDay(page, "2025-03-27")
  await addLog(drawer, { start: "08:00", end: null, pause: 0 })
  await addLog(drawer, { start: "18:00", end: null, pause: 0 })
  await expectRejected(page, drawer, "Only one open-ended time log is allowed")

  // The log added last is still expanded
  await drawer.getByRole("button", { name: "Remove log 2" }).click()
  await expect(logRows(drawer).first()).toContainText("open")
  await saveDrawer(page, drawer, "Saved Thu 27 Mar")

  // An open log contributes 0 minutes until it is closed
  await page.reload()
  const cells = rowCells(page, "2025-03-27")
  await expect(cells.type).toHaveText("Work")
  await expect(cells.duration).toHaveText("00:00")

  const reopened = await openDay(page, "2025-03-27")
  await logRows(reopened).first().click()
  await expect(reopened.getByLabel("End", { exact: true })).toHaveValue("")
})

test("rejects overlapping logs", async ({ page, claimDays }) => {
  await claimDays("2025-03-28")
  await page.reload()

  const drawer = await openDay(page, "2025-03-28")
  await addLog(drawer, { start: "08:00", end: "12:00", pause: 30 })
  await addLog(drawer, { start: "11:00", end: "15:00", pause: 0 })
  await expectRejected(page, drawer, "Time logs must not overlap")

  await expectNoEntry(page, "2025-03-28", "Open Friday, March 28: no entry")
})
