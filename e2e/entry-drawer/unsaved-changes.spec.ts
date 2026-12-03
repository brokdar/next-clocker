import {
  addLog,
  dayButton,
  drawerFor,
  drawerTitle,
  expect,
  logRows,
  openDay,
  selectOption,
  test,
} from "./helpers"

test.beforeEach(async ({ page }) => {
  await page.goto("/calendar/2025/3")
})

test("closing with edits asks before discarding them", async ({
  page,
  claimDays,
}) => {
  await claimDays("2025-03-22")
  await page.reload()

  const drawer = await openDay(page, "2025-03-22")
  await addLog(drawer, { start: "10:00", end: "14:00", pause: 0 })

  await page.keyboard.press("Escape")
  const confirm = page.getByRole("alertdialog", {
    name: "Discard unsaved changes?",
  })
  await expect(confirm).toContainText(
    "Your edits to Sat 22 Mar haven't been saved."
  )

  // Keep editing: nothing is lost
  await confirm.getByRole("button", { name: "Keep editing" }).click()
  await expect(confirm).toBeHidden()
  await expect(logRows(drawer)).toHaveCount(1)

  await drawer.getByRole("button", { name: "Close" }).click()
  await confirm.getByRole("button", { name: "Discard" }).click()
  await expect(drawer).toBeHidden()
  await expect(dayButton(page, "2025-03-22")).toHaveAccessibleName(
    "Open Saturday, March 22: no entry"
  )

  await page.reload()
  await expect(dayButton(page, "2025-03-22")).toHaveAccessibleName(
    "Open Saturday, March 22: no entry"
  )
})

test("an unchanged or reverted form closes without asking", async ({
  page,
  claimDays,
}) => {
  await claimDays("2025-03-23")
  await page.reload()

  let drawer = await openDay(page, "2025-03-23")
  await page.keyboard.press("Escape")
  await expect(drawer).toBeHidden()

  drawer = await openDay(page, "2025-03-23")
  await selectOption(drawer, "Entry type", "Vacation")
  await selectOption(drawer, "Entry type", "Work")
  await page.keyboard.press("Escape")
  await expect(drawer).toBeHidden()
  await expect(
    page.getByRole("alertdialog", { name: "Discard unsaved changes?" })
  ).toBeHidden()
})

test("unsaved edits block stepping to another day", async ({
  page,
  claimDays,
}) => {
  await claimDays("2025-03-29")
  await page.reload()

  const drawer = await openDay(page, "2025-03-29")
  await addLog(drawer, { start: "10:00", end: "14:00", pause: 0 })
  await drawer.getByRole("heading", { name: drawerTitle("2025-03-29") }).click()
  await page.keyboard.press("ArrowDown")

  await expect(
    page.getByText("Save or discard your changes before switching days")
  ).toBeVisible()
  await expect(drawer).toBeVisible()
  await expect(drawerFor(page, "2025-03-30")).toBeHidden()
  await expect(logRows(drawer)).toHaveCount(1)
})
