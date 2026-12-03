import {
  addLog,
  expect,
  fillExpandedLog,
  logRows,
  openDay,
  seedEntry,
  test,
  violationBoxes,
  violationsPanel,
} from "./helpers"

// Fixture month 2025-04 belongs to this chunk (holidays: 04-18, 04-21).
// Default rules (DEFAULT_SETTINGS): max 600 min work; ≥ 360 min needs 30 min
// break; ≥ 540 min needs 45 min break; 660 min rest between work days.
// The drawer re-checks compliance live as logs are edited, so both sides of
// each boundary are checked without saving.

test.beforeEach(async ({ page }) => {
  await page.goto("/calendar/2025/4")
})

test("max work hours: 600 min is allowed, 601 min is a violation", async ({
  page,
  claimDays,
}) => {
  await claimDays("2025-04-01")
  await page.reload()

  const drawer = await openDay(page, "2025-04-01")
  // 07:00–17:45 = 645 − 45 pause = 600 min; 45 min break covers the 9h rule
  await addLog(drawer, { start: "07:00", end: "17:45", pause: 45 })
  await expect(drawer.getByText("10:00 work")).toBeVisible()
  await expect(violationsPanel(drawer)).toBeHidden()

  // One minute more: 601 min
  await fillExpandedLog(drawer, { end: "17:46" })
  await expect(violationsPanel(drawer)).toBeVisible()
  await expect(violationBoxes(drawer)).toHaveCount(1)
  await expect(
    drawer.getByRole("checkbox", {
      name: "Worked 601 minutes exceeding maximum of 600 minutes",
    })
  ).not.toBeChecked()
})

test("break after 6h: 30 min required from exactly 360 min", async ({
  page,
  claimDays,
}) => {
  await claimDays("2025-04-02")
  await page.reload()

  const drawer = await openDay(page, "2025-04-02")
  // 359 min without a break: below the threshold
  await addLog(drawer, { start: "08:00", end: "13:59", pause: 0 })
  await expect(violationsPanel(drawer)).toBeHidden()

  // 360 min without a break
  await fillExpandedLog(drawer, { end: "14:00" })
  await expect(
    drawer.getByRole("checkbox", {
      name: "Insufficient break 0min for duration 360min",
    })
  ).toBeVisible()

  // 08:00–14:25 − 25 = 360 min with a 25 min break: still too short
  await fillExpandedLog(drawer, { end: "14:25", pause: 25 })
  await expect(
    drawer.getByRole("checkbox", {
      name: "Insufficient break 25min for duration 360min",
    })
  ).toBeVisible()
  await expect(violationBoxes(drawer)).toHaveCount(1)

  // 08:00–14:30 − 30 = 360 min with 30 min break: compliant
  await fillExpandedLog(drawer, { end: "14:30", pause: 30 })
  await expect(drawer.getByText("06:00 work")).toBeVisible()
  await expect(violationsPanel(drawer)).toBeHidden()
})

test("break after 9h: 45 min required from exactly 540 min", async ({
  page,
  claimDays,
}) => {
  await claimDays("2025-04-03")
  await page.reload()

  const drawer = await openDay(page, "2025-04-03")
  // 08:00–17:29 − 30 = 539 min: the 6h rule applies and 30 min is enough
  await addLog(drawer, { start: "08:00", end: "17:29", pause: 30 })
  await expect(violationsPanel(drawer)).toBeHidden()

  // 08:00–17:30 − 30 = 540 min: now 45 min are required
  await fillExpandedLog(drawer, { end: "17:30" })
  await expect(
    drawer.getByRole("checkbox", {
      name: "Insufficient extended break 30min for duration 540min",
    })
  ).toBeVisible()
  await expect(violationBoxes(drawer)).toHaveCount(1)

  // 08:00–17:45 − 45 = 540 min with 45 min break: compliant
  await fillExpandedLog(drawer, { end: "17:45", pause: 45 })
  await expect(drawer.getByText("09:00 work")).toBeVisible()
  await expect(violationsPanel(drawer)).toBeHidden()
})

test("over 10h with a short break reports both violations", async ({
  page,
  claimDays,
}) => {
  await claimDays("2025-04-07")
  await page.reload()

  const drawer = await openDay(page, "2025-04-07")
  // 07:00–18:00 − 30 = 630 min: over the max, and 30 < 45 min break
  await addLog(drawer, { start: "07:00", end: "18:00", pause: 30 })
  await expect(violationBoxes(drawer)).toHaveCount(2)
  await expect(
    drawer.getByRole("checkbox", {
      name: "Worked 630 minutes exceeding maximum of 600 minutes",
    })
  ).toBeVisible()
  await expect(
    drawer.getByRole("checkbox", {
      name: "Insufficient extended break 30min for duration 630min",
    })
  ).toBeVisible()
})

test("gaps between logs count as break time", async ({ page, claimDays }) => {
  await claimDays("2025-04-04")
  await page.reload()

  const drawer = await openDay(page, "2025-04-04")
  // 240 + 120 = 360 min, the 12:00–12:30 gap is a 30 min break
  await addLog(drawer, { start: "08:00", end: "12:00", pause: 0 })
  await addLog(drawer, { start: "12:30", end: "14:30", pause: 0 })
  await expect(drawer.getByText("06:00 work")).toBeVisible()
  await expect(drawer.getByText("00:30 pause")).toBeVisible()
  await expect(violationsPanel(drawer)).toBeHidden()

  // Start the second log a minute earlier: 240 + 121 = 361 min, 29 min gap
  await fillExpandedLog(drawer, { start: "12:29" })
  await expect(
    drawer.getByRole("checkbox", {
      name: "Insufficient break 29min for duration 361min",
    })
  ).toBeVisible()
})

test("travel that counts as work counts towards the limits", async ({
  page,
  claimDays,
}) => {
  await claimDays("2025-04-10")
  await page.reload()

  const drawer = await openDay(page, "2025-04-10")
  // 08:00–12:00 work + 12:00–14:00 travel, no gap and no pause
  await addLog(drawer, { start: "08:00", end: "12:00", pause: 0 })
  await addLog(drawer, {
    type: "travel",
    start: "12:00",
    end: "14:00",
    pause: 0,
  })
  // Travel not counted: 240 min, no break needed
  await expect(violationsPanel(drawer)).toBeHidden()

  // Counted: 240 + 120 = 360 min without a break
  await drawer.getByRole("switch", { name: "Counts as work time" }).check()
  await expect(
    drawer.getByRole("checkbox", {
      name: "Insufficient break 0min for duration 360min",
    })
  ).toBeVisible()
})

test("rest period: 660 min since the previous day is allowed, 659 is not", async ({
  page,
  request,
  claimDays,
}) => {
  await claimDays("2025-04-08", "2025-04-09")
  // Previous day ends at 22:00 (12:00–22:00 − 45 = 555 min, compliant)
  await seedEntry(request, "2025-04-08", "work", [
    { start: "12:00", end: "22:00", pause: 45 },
  ])
  await page.reload()

  const drawer = await openDay(page, "2025-04-09")
  // 22:00 → 09:00 = 120 + 540 = 660 min of rest
  await addLog(drawer, { start: "09:00", end: "17:30", pause: 30 })
  await expect(violationsPanel(drawer)).toBeHidden()

  // 22:00 → 08:59 = 659 min
  await fillExpandedLog(drawer, { start: "08:59" })
  await expect(violationBoxes(drawer)).toHaveCount(1)
  await expect(
    drawer.getByRole("checkbox", {
      name: "Rest period of 659 minutes is less than required 660 minutes",
    })
  ).toBeVisible()
})

test("an open-ended log on the previous day can't be rest-checked", async ({
  page,
  request,
  claimDays,
}) => {
  await claimDays("2025-04-14", "2025-04-15")
  await seedEntry(request, "2025-04-14", "work", [
    { start: "07:00", end: null, pause: 0 },
  ])
  await page.reload()

  const drawer = await openDay(page, "2025-04-15")
  await addLog(drawer, { start: "08:00", end: "16:30", pause: 30 })
  await expect(logRows(drawer)).toHaveCount(1)
  await expect(
    drawer.getByRole("checkbox", {
      name: "Cannot check rest period: Previous work day has an open-ended work log",
    })
  ).toBeVisible()
})
