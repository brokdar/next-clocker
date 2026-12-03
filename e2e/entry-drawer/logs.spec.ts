import {
  addLog,
  dayButton,
  expect,
  fillExpandedLog,
  logRows,
  openDay,
  rowCells,
  saveDrawer,
  seedEntry,
  test,
} from "./helpers"

// Fixture month 2025-03 belongs to this chunk; it starts out empty.
// Default settings: 8h (480 min) standard day, 45 min default pause.

test.beforeEach(async ({ page }) => {
  await page.goto("/calendar/2025/3")
})

test("creates a work day with a location and persists it", async ({
  page,
  claimDays,
}) => {
  await claimDays("2025-03-03")
  await page.reload()

  const drawer = await openDay(page, "2025-03-03")
  await expect(drawer.getByText("No time logs yet.")).toBeVisible()
  await expect(drawer.getByRole("button", { name: "Delete" })).toBeHidden()

  // 08:00–16:30 minus 30 min pause = 480 min → exactly the standard day
  await addLog(drawer, {
    start: "08:00",
    end: "16:30",
    pause: 30,
    location: "home",
  })
  await expect(drawer.getByText("08:00 work")).toBeVisible()
  await expect(drawer.getByText("00:30 pause")).toBeVisible()

  await saveDrawer(page, drawer, "Saved Mon 3 Mar")

  await page.reload()
  await expect(dayButton(page, "2025-03-03")).toHaveAccessibleName(
    "Open Monday, March 3: Work"
  )
  const cells = rowCells(page, "2025-03-03")
  await expect(cells.type).toHaveText("Work")
  await expect(cells.location.getByLabel("home", { exact: true })).toBeVisible()
  await expect(cells.duration).toHaveText("08:00")
  await expect(cells.flextime).toHaveText("00:00")

  const reopened = await openDay(page, "2025-03-03")
  await expect(logRows(reopened)).toHaveCount(1)
  await logRows(reopened).first().click()
  await expect(reopened.getByLabel("Start", { exact: true })).toHaveValue(
    "08:00"
  )
  await expect(reopened.getByLabel("End", { exact: true })).toHaveValue("16:30")
  await expect(reopened.getByLabel("Pause (min)")).toHaveValue("30")
  await expect(
    reopened.getByRole("combobox", { name: "Log 1 location" })
  ).toHaveText("Home")
})

test("the first new log gets the default pause, later ones none", async ({
  page,
  claimDays,
}) => {
  await claimDays("2025-03-19")
  await page.reload()

  const drawer = await openDay(page, "2025-03-19")
  await drawer.getByRole("button", { name: "Add time log" }).click()
  // Smart start for an empty day is 09:00, open-ended, default pause 45
  await expect(drawer.getByLabel("Start", { exact: true })).toHaveValue("09:00")
  await expect(drawer.getByLabel("End", { exact: true })).toHaveValue("")
  await expect(drawer.getByLabel("Pause (min)")).toHaveValue("45")

  await fillExpandedLog(drawer, { end: "12:00" })
  // The next log starts where the last one ended
  await drawer.getByRole("button", { name: "Add from 12:00" }).click()
  await expect(drawer.getByLabel("Start", { exact: true })).toHaveValue("12:00")
  await expect(drawer.getByLabel("Pause (min)")).toHaveValue("0")
})

test("edits an existing log and persists the new duration", async ({
  page,
  request,
  claimDays,
}) => {
  await claimDays("2025-03-05")
  await seedEntry(request, "2025-03-05", "work", [
    { start: "08:00", end: "16:30", pause: 30, location: "office" },
  ])
  await page.reload()
  await expect(rowCells(page, "2025-03-05").duration).toHaveText("08:00")

  const drawer = await openDay(page, "2025-03-05")
  await expect(logRows(drawer)).toHaveCount(1)
  await logRows(drawer).first().click()
  // 08:00–17:00 minus 30 = 510 min → +30 against the 480 min standard
  await fillExpandedLog(drawer, { end: "17:00" })
  await expect(drawer.getByText("08:30 work")).toBeVisible()
  await expect(drawer.getByText("+00:30")).toBeVisible()

  await saveDrawer(page, drawer, "Saved Wed 5 Mar")

  await page.reload()
  const cells = rowCells(page, "2025-03-05")
  await expect(cells.duration).toHaveText("08:30")
  await expect(cells.flextime).toHaveText("+00:30")
  await expect(
    cells.location.getByLabel("office", { exact: true })
  ).toBeVisible()
})

test("adds multiple logs, then removes one", async ({ page, claimDays }) => {
  await claimDays("2025-03-06")
  await page.reload()

  const drawer = await openDay(page, "2025-03-06")
  await addLog(drawer, {
    start: "08:00",
    end: "12:00",
    pause: 0,
    location: "office",
  })
  await expect(
    drawer.getByRole("button", { name: "Add from 12:00" })
  ).toBeVisible()
  await addLog(drawer, {
    start: "13:00",
    end: "17:00",
    pause: 0,
    location: "customer",
  })

  // 240 + 240 = 480 min work; the 12:00–13:00 gap counts as pause
  await expect(logRows(drawer)).toHaveCount(2)
  await expect(drawer.getByText("08:00 work")).toBeVisible()
  await expect(drawer.getByText("01:00 pause")).toBeVisible()

  await saveDrawer(page, drawer, "Saved Thu 6 Mar")

  await page.reload()
  let cells = rowCells(page, "2025-03-06")
  await expect(cells.duration).toHaveText("08:00")
  await expect(cells.flextime).toHaveText("00:00")
  await expect(
    cells.location.getByLabel("office", { exact: true })
  ).toBeVisible()
  await expect(
    cells.location.getByLabel("customer", { exact: true })
  ).toBeVisible()

  const reopened = await openDay(page, "2025-03-06")
  await expect(logRows(reopened)).toHaveCount(2)
  await logRows(reopened).nth(1).click()
  await reopened.getByRole("button", { name: "Remove log 2" }).click()
  await expect(logRows(reopened)).toHaveCount(1)
  await expect(reopened.getByText("04:00 work")).toBeVisible()
  await saveDrawer(page, reopened, "Saved Thu 6 Mar")

  await page.reload()
  cells = rowCells(page, "2025-03-06")
  await expect(cells.duration).toHaveText("04:00")
  await expect(cells.flextime).toHaveText("-04:00")
  await expect(cells.location.getByLabel("customer")).toHaveCount(0)
})

test("travel that counts as work adds to the day's duration", async ({
  page,
  claimDays,
}) => {
  await claimDays("2025-03-04")
  await page.reload()

  const drawer = await openDay(page, "2025-03-04")
  await addLog(drawer, { start: "08:00", end: "12:00", pause: 0 })
  await addLog(drawer, {
    type: "travel",
    start: "13:00",
    end: "15:00",
    pause: 0,
    countsAsWork: true,
  })
  // 240 work + 120 counted travel = 360; the 60 min gap is pause
  await expect(drawer.getByText("06:00 work")).toBeVisible()
  await expect(drawer.getByText("01:00 pause")).toBeVisible()
  await expect(drawer.getByText("-02:00")).toBeVisible()

  await saveDrawer(page, drawer, "Saved Tue 4 Mar")

  await page.reload()
  const cells = rowCells(page, "2025-03-04")
  await expect(cells.duration).toHaveText("06:00")
  await expect(cells.flextime).toHaveText("-02:00")

  const reopened = await openDay(page, "2025-03-04")
  await logRows(reopened).nth(1).click()
  await expect(
    reopened.getByRole("combobox", { name: "Log 2 type" })
  ).toHaveText("Travel")
  await expect(
    reopened.getByRole("switch", { name: "Counts as work time" })
  ).toBeChecked()
})

test("travel that does not count as work is left out", async ({
  page,
  claimDays,
}) => {
  await claimDays("2025-03-31")
  await page.reload()

  const drawer = await openDay(page, "2025-03-31")
  await addLog(drawer, { start: "08:00", end: "12:00", pause: 0 })
  await addLog(drawer, {
    type: "travel",
    start: "13:00",
    end: "15:00",
    pause: 0,
  })
  await expect(
    drawer.getByRole("switch", { name: "Counts as work time" })
  ).not.toBeChecked()
  // Only the 240 work minutes count; travel isn't a qualifying log, so no gap
  await expect(drawer.getByText("04:00 work")).toBeVisible()
  await expect(drawer.getByText("00:00 pause")).toBeVisible()
  await expect(drawer.getByText("-04:00")).toBeVisible()

  await saveDrawer(page, drawer, "Saved Mon 31 Mar")

  await page.reload()
  const cells = rowCells(page, "2025-03-31")
  await expect(cells.duration).toHaveText("04:00")
  await expect(cells.flextime).toHaveText("-04:00")

  const reopened = await openDay(page, "2025-03-31")
  await expect(logRows(reopened)).toHaveCount(2)
  await logRows(reopened).nth(1).click()
  await expect(
    reopened.getByRole("combobox", { name: "Log 2 type" })
  ).toHaveText("Travel")
  await expect(
    reopened.getByRole("switch", { name: "Counts as work time" })
  ).not.toBeChecked()
})

test("saves a trimmed note and clears it again", async ({
  page,
  claimDays,
}) => {
  await claimDays("2025-03-07")
  await page.reload()

  const drawer = await openDay(page, "2025-03-07")
  await addLog(drawer, { start: "08:00", end: "16:30", pause: 30 })
  await drawer.getByLabel("Note").fill("  Quarterly planning  ")
  await saveDrawer(page, drawer, "Saved Fri 7 Mar")

  await page.reload()
  await expect(rowCells(page, "2025-03-07").note).toHaveText(
    "Quarterly planning"
  )

  const reopened = await openDay(page, "2025-03-07")
  await expect(reopened.getByLabel("Note")).toHaveValue("Quarterly planning")
  await reopened.getByLabel("Note").fill("")
  await saveDrawer(page, reopened, "Saved Fri 7 Mar")

  await page.reload()
  await expect(rowCells(page, "2025-03-07").note).toHaveText("")
})

test("deletes an entry after confirmation", async ({
  page,
  request,
  claimDays,
}) => {
  await claimDays("2025-03-14")
  await seedEntry(request, "2025-03-14", "work", [
    { start: "08:00", end: "16:30", pause: 30 },
  ])
  await page.reload()

  const drawer = await openDay(page, "2025-03-14")
  await drawer.getByRole("button", { name: "Delete" }).click()
  const confirm = page.getByRole("alertdialog", { name: "Delete entry?" })
  await expect(confirm).toContainText("Fri 14 Mar")

  // Cancel keeps the entry and the drawer
  await confirm.getByRole("button", { name: "Cancel" }).click()
  await expect(confirm).toBeHidden()
  await expect(logRows(drawer)).toHaveCount(1)

  await drawer.getByRole("button", { name: "Delete" }).click()
  await confirm.getByRole("button", { name: "Delete" }).click()
  await expect(
    page.getByText("Deleted Fri 14 Mar", { exact: true })
  ).toBeVisible()
  await expect(drawer).toBeHidden()

  await page.reload()
  await expect(dayButton(page, "2025-03-14")).toHaveAccessibleName(
    "Open Friday, March 14: no entry"
  )
  await expect(rowCells(page, "2025-03-14").duration).toHaveText("—")
})
