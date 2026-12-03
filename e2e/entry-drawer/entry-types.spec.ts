import {
  addLog,
  dayButton,
  expect,
  logRows,
  openDay,
  rowCells,
  saveDrawer,
  seedEntry,
  selectOption,
  test,
} from "./helpers"

test.beforeEach(async ({ page }) => {
  await page.goto("/calendar/2025/3")
})

const NON_WORK = [
  {
    day: "2025-03-11",
    option: "Vacation",
    badge: "Vacation",
    toast: "Saved Tue 11 Mar",
    name: "Open Tuesday, March 11: Vacation",
  },
  {
    day: "2025-03-13",
    option: "Flextime",
    badge: "Flex",
    toast: "Saved Thu 13 Mar",
    name: "Open Thursday, March 13: Flex",
  },
  {
    day: "2025-03-17",
    option: "Sick",
    badge: "Sick",
    toast: "Saved Mon 17 Mar",
    name: "Open Monday, March 17: Sick",
  },
]

for (const t of NON_WORK) {
  test(`creates a ${t.option.toLowerCase()} day`, async ({
    page,
    claimDays,
  }) => {
    await claimDays(t.day)
    await page.reload()

    const drawer = await openDay(page, t.day)
    await selectOption(drawer, "Entry type", t.option)
    // Non-work entries have no time logs; a new one may span a range
    await expect(
      drawer.getByRole("heading", { name: "Time logs" })
    ).toBeHidden()
    await expect(
      drawer.getByRole("button", { name: "Add time log" })
    ).toBeHidden()
    await expect(
      drawer.getByRole("checkbox", { name: "Apply to date range" })
    ).not.toBeChecked()

    await saveDrawer(page, drawer, t.toast)

    await page.reload()
    await expect(dayButton(page, t.day)).toHaveAccessibleName(t.name)
    const cells = rowCells(page, t.day)
    await expect(cells.type).toHaveText(t.badge)
    await expect(cells.duration).toHaveText("—")

    const reopened = await openDay(page, t.day)
    await expect(
      reopened.getByRole("combobox", { name: "Entry type" })
    ).toHaveText(t.option)
    // Existing entries can be deleted, but no longer bulk-applied
    await expect(reopened.getByRole("button", { name: "Delete" })).toBeVisible()
    await expect(
      reopened.getByRole("checkbox", { name: "Apply to date range" })
    ).toBeHidden()
  })
}

test("switching a work day to sick drops its logs", async ({
  page,
  request,
  claimDays,
}) => {
  await claimDays("2025-03-12")
  await seedEntry(request, "2025-03-12", "work", [
    { start: "08:00", end: "16:30", pause: 30 },
  ])
  await page.reload()

  const drawer = await openDay(page, "2025-03-12")
  await expect(logRows(drawer)).toHaveCount(1)

  await selectOption(drawer, "Entry type", "Sick")
  // Back to work: the logs were cleared, not hidden
  await selectOption(drawer, "Entry type", "Work")
  await expect(drawer.getByText("No time logs yet.")).toBeVisible()
  await selectOption(drawer, "Entry type", "Sick")

  await saveDrawer(page, drawer, "Saved Wed 12 Mar")

  await page.reload()
  const cells = rowCells(page, "2025-03-12")
  await expect(cells.type).toHaveText("Sick")
  await expect(cells.duration).toHaveText("—")
  await expect(cells.flextime).toHaveText("")
})

test("switching a vacation day back to work saves the new logs", async ({
  page,
  request,
  claimDays,
}) => {
  await claimDays("2025-03-18")
  await seedEntry(request, "2025-03-18", "vacation")
  await page.reload()

  const drawer = await openDay(page, "2025-03-18")
  await selectOption(drawer, "Entry type", "Work")
  // 09:00–18:00 minus 45 = 495 min → +15
  await addLog(drawer, { start: "09:00", end: "18:00", pause: 45 })
  await saveDrawer(page, drawer, "Saved Tue 18 Mar")

  await page.reload()
  const cells = rowCells(page, "2025-03-18")
  await expect(cells.type).toHaveText("Work")
  await expect(cells.duration).toHaveText("08:15")
  await expect(cells.flextime).toHaveText("+00:15")
})
