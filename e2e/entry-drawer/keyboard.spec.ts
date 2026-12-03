import {
  addLog,
  drawerFor,
  drawerTitle,
  expect,
  logRows,
  openDay,
  rowCells,
  seedEntry,
  test,
} from "./helpers"
import type { Locator } from "@playwright/test"

test.beforeEach(async ({ page }) => {
  await page.goto("/calendar/2025/3")
})

/** Put focus on the drawer itself (not a control) so arrows step days. */
async function focusDrawer(drawer: Locator, day: string) {
  await drawer.getByRole("heading", { name: drawerTitle(day) }).click()
}

test("Ctrl+S saves the open entry", async ({ page, claimDays }) => {
  await claimDays("2025-03-10")
  await page.reload()

  const drawer = await openDay(page, "2025-03-10")
  // 09:00–17:30 minus 30 = 480 min
  await addLog(drawer, { start: "09:00", end: "17:30", pause: 30 })
  await page.keyboard.press("Control+s")
  await expect(
    page.getByText("Saved Mon 10 Mar", { exact: true })
  ).toBeVisible()
  await expect(drawer).toBeHidden()

  await page.reload()
  await expect(rowCells(page, "2025-03-10").duration).toHaveText("08:00")
})

test("arrow keys step between days inside the drawer", async ({
  page,
  request,
  claimDays,
}) => {
  await claimDays("2025-03-20", "2025-03-21")
  await seedEntry(request, "2025-03-21", "work", [
    { start: "07:30", end: "16:00", pause: 30, location: "home" },
  ])
  await page.reload()

  const first = await openDay(page, "2025-03-20")
  await expect(first.getByText("No time logs yet.")).toBeVisible()
  await focusDrawer(first, "2025-03-20")

  await page.keyboard.press("ArrowDown")
  const next = drawerFor(page, "2025-03-21")
  await expect(next).toBeVisible()
  await expect(logRows(next)).toHaveCount(1)
  await expect(logRows(next).first()).toContainText("07:30")
  await expect(logRows(next).first()).toContainText("16:00")

  await page.keyboard.press("ArrowLeft")
  await expect(drawerFor(page, "2025-03-20")).toBeVisible()
  await expect(
    drawerFor(page, "2025-03-20").getByText("No time logs yet.")
  ).toBeVisible()

  await page.keyboard.press("ArrowRight")
  await expect(drawerFor(page, "2025-03-21")).toBeVisible()
  await page.keyboard.press("ArrowUp")
  await expect(drawerFor(page, "2025-03-20")).toBeVisible()
})

test("arrow keys inside a control don't switch days", async ({
  page,
  claimDays,
}) => {
  await claimDays("2025-03-20")
  await page.reload()

  const drawer = await openDay(page, "2025-03-20")
  await drawer.getByLabel("Note").focus()
  await page.keyboard.press("ArrowDown")
  await page.keyboard.press("ArrowRight")
  await expect(drawer).toBeVisible()
  await expect(drawer.getByLabel("Note")).toBeFocused()
})

test("stepping stops at the first day of the month", async ({ page }) => {
  // Opening a day without saving changes nothing
  const drawer = await openDay(page, "2025-03-01")
  await focusDrawer(drawer, "2025-03-01")
  await page.keyboard.press("ArrowUp")
  await page.keyboard.press("ArrowDown")
  await expect(drawerFor(page, "2025-03-02")).toBeVisible()
  await page.keyboard.press("ArrowUp")
  await page.keyboard.press("ArrowUp")
  await expect(drawerFor(page, "2025-03-01")).toBeVisible()
})
