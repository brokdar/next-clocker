import {
  addLog,
  BLOCKED_TOAST,
  dayButton,
  expect,
  hasEntry,
  openDay,
  saveDrawer,
  seedEntry,
  test,
} from "./helpers"

// Saving a work day with violations is blocked until every violation is
// confirmed; confirmations are stored with the entry.

const MAX_630 = "Worked 630 minutes exceeding maximum of 600 minutes"
const BREAK_630 = "Insufficient extended break 30min for duration 630min"

test.beforeEach(async ({ page }) => {
  await page.goto("/calendar/2025/4")
})

test("a violation must be acknowledged before saving", async ({
  page,
  request,
  claimDays,
}) => {
  await claimDays("2025-04-23")
  await page.reload()

  const drawer = await openDay(page, "2025-04-23")
  // 07:00–18:00 − 45 = 615 min: over the max (45 min break is enough)
  await addLog(drawer, { start: "07:00", end: "18:00", pause: 45 })
  const ack = drawer.getByRole("checkbox", {
    name: "Worked 615 minutes exceeding maximum of 600 minutes",
  })
  await expect(ack).not.toBeChecked()

  await drawer.getByRole("button", { name: "Save", exact: true }).click()
  await expect(page.getByText(BLOCKED_TOAST, { exact: true })).toBeVisible()
  await expect(drawer).toBeVisible()
  expect(await hasEntry(request, "2025-04-23")).toBe(false)

  await ack.check()
  await saveDrawer(page, drawer, "Saved Wed 23 Apr")

  await page.reload()
  await expect(dayButton(page, "2025-04-23")).toHaveAccessibleName(
    "Open Wednesday, April 23: Work, compliance issue"
  )
  const reopened = await openDay(page, "2025-04-23")
  await expect(
    reopened.getByRole("checkbox", {
      name: "Worked 615 minutes exceeding maximum of 600 minutes",
    })
  ).toBeChecked()
})

test("every violation of the day must be acknowledged", async ({
  page,
  request,
  claimDays,
}) => {
  await claimDays("2025-04-22")
  await page.reload()

  const drawer = await openDay(page, "2025-04-22")
  // 07:00–18:00 − 30 = 630 min: over the max and short of a 45 min break
  await addLog(drawer, { start: "07:00", end: "18:00", pause: 30 })
  await drawer.getByRole("checkbox", { name: MAX_630 }).check()

  // Only one of two confirmed: still blocked
  await drawer.getByRole("button", { name: "Save", exact: true }).click()
  await expect(page.getByText(BLOCKED_TOAST, { exact: true })).toBeVisible()
  expect(await hasEntry(request, "2025-04-22")).toBe(false)

  await drawer.getByRole("checkbox", { name: BREAK_630 }).check()
  await saveDrawer(page, drawer, "Saved Tue 22 Apr")

  // Both acknowledgements survive a reload
  await page.reload()
  const reopened = await openDay(page, "2025-04-22")
  await expect(reopened.getByRole("checkbox", { name: MAX_630 })).toBeChecked()
  await expect(
    reopened.getByRole("checkbox", { name: BREAK_630 })
  ).toBeChecked()

  // Withdrawing one blocks saving again (Ctrl+S takes the same path)
  await reopened.getByRole("checkbox", { name: BREAK_630 }).uncheck()
  await page.keyboard.press("Control+s")
  await expect(page.getByText(BLOCKED_TOAST, { exact: true })).toBeVisible()
  await expect(reopened).toBeVisible()
})

test("a day without violations saves without confirmation", async ({
  page,
  claimDays,
}) => {
  await claimDays("2025-04-24")
  await page.reload()

  const drawer = await openDay(page, "2025-04-24")
  // Exactly at the limits: 07:00–17:45 − 45 = 600 min with a 45 min break
  await addLog(drawer, { start: "07:00", end: "17:45", pause: 45 })
  await expect(drawer.getByRole("checkbox")).toHaveCount(0)
  await saveDrawer(page, drawer, "Saved Thu 24 Apr")

  await page.reload()
  await expect(dayButton(page, "2025-04-24")).toHaveAccessibleName(
    "Open Thursday, April 24: Work"
  )
})

test("an acknowledged rest-period violation is flagged on its day", async ({
  page,
  request,
  claimDays,
}) => {
  await claimDays("2025-04-08", "2025-04-09")
  await seedEntry(request, "2025-04-08", "work", [
    { start: "12:00", end: "22:00", pause: 45 },
  ])
  await page.reload()

  const drawer = await openDay(page, "2025-04-09")
  // 22:00 → 08:00 = 120 + 480 = 600 min of rest (< 660)
  await addLog(drawer, { start: "08:00", end: "16:30", pause: 30 })
  const ack = drawer.getByRole("checkbox", {
    name: "Rest period of 600 minutes is less than required 660 minutes",
  })
  await ack.check()
  await saveDrawer(page, drawer, "Saved Wed 9 Apr")

  await page.reload()
  await expect(dayButton(page, "2025-04-09")).toHaveAccessibleName(
    "Open Wednesday, April 9: Work, compliance issue"
  )
  await expect(dayButton(page, "2025-04-08")).toHaveAccessibleName(
    "Open Tuesday, April 8: Work"
  )
  const banner = page.getByRole("region", { name: "Compliance issues" })
  await banner.getByRole("button", { name: "1 compliance issue" }).click()
  await expect(banner.getByRole("listitem")).toHaveText([
    "2025-04-09 — Insufficient rest period",
  ])

  const reopened = await openDay(page, "2025-04-09")
  await expect(
    reopened.getByRole("checkbox", {
      name: "Rest period of 600 minutes is less than required 660 minutes",
    })
  ).toBeChecked()
})
