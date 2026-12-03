import { expect, test } from "@playwright/test"
import {
  clearDays,
  dayControl,
  dragDay,
  focusDay,
  getEntry,
  logsOf,
  openJune,
  putEntry,
  row,
  toast,
  travel,
  work,
} from "./helpers"

test.describe("drag and drop", () => {
  test("dragging a day moves it, Undo puts it back", async ({
    page,
    request,
  }) => {
    // Mon 2 Jun → Tue 3 Jun. 08:00–17:15 with 45 min pause = 510 min = 08:30
    const logs = [work("08:00", "17:15", 45, "office")]
    await clearDays(request, ["2025-06-02", "2025-06-03"])
    await putEntry(request, "2025-06-02", "work", logs)

    await openJune(page)
    await expect(dayControl(page, "2025-06-02")).toHaveAccessibleName(
      "Open Monday, June 2: Work"
    )
    await focusDay(page, "2025-06-02")
    await dragDay(page, "2025-06-02", "2025-06-03")

    await expect(toast(page, "Moved Mon 2 Jun → Tue 3 Jun")).toBeVisible()
    await expect(dayControl(page, "2025-06-02")).toHaveAccessibleName(
      "Open Monday, June 2: no entry"
    )
    await expect(dayControl(page, "2025-06-03")).toHaveAccessibleName(
      "Open Tuesday, June 3: Work"
    )
    await expect(row(page, "2025-06-03").getByRole("cell").nth(3)).toHaveText(
      "08:30"
    )
    expect(await getEntry(request, "2025-06-02")).toBeNull()
    expect(logsOf(await getEntry(request, "2025-06-03"))).toEqual(logs)

    await toast(page, "Moved Mon 2 Jun → Tue 3 Jun")
      .getByRole("button", { name: "Undo" })
      .click()
    await expect(toast(page, "Undone")).toBeVisible()
    await expect(dayControl(page, "2025-06-02")).toHaveAccessibleName(
      "Open Monday, June 2: Work"
    )
    await expect(dayControl(page, "2025-06-03")).toHaveAccessibleName(
      "Open Tuesday, June 3: no entry"
    )
    expect(logsOf(await getEntry(request, "2025-06-02"))).toEqual(logs)
    expect(await getEntry(request, "2025-06-03")).toBeNull()
  })

  test("Ctrl-dragging copies a day with all its logs, Undo removes the copy", async ({
    page,
    request,
  }) => {
    // Wed 4 Jun → Thu 5 Jun. 240 min work + 90 min counted travel = 05:30
    const logs = [
      work("09:00", "13:00", 0, "home"),
      travel("14:00", "15:30", true),
    ]
    await clearDays(request, ["2025-06-04", "2025-06-05"])
    await putEntry(request, "2025-06-04", "work", logs)

    await openJune(page)
    await focusDay(page, "2025-06-04")
    await dragDay(page, "2025-06-04", "2025-06-05", { copy: true })

    await expect(toast(page, "Copied Wed 4 Jun → Thu 5 Jun")).toBeVisible()
    await expect(dayControl(page, "2025-06-04")).toHaveAccessibleName(
      "Open Wednesday, June 4: Work"
    )
    await expect(dayControl(page, "2025-06-05")).toHaveAccessibleName(
      "Open Thursday, June 5: Work"
    )
    await expect(row(page, "2025-06-05").getByRole("cell").nth(3)).toHaveText(
      "05:30"
    )
    expect(logsOf(await getEntry(request, "2025-06-04"))).toEqual(logs)
    expect(logsOf(await getEntry(request, "2025-06-05"))).toEqual(logs)

    await toast(page, "Copied Wed 4 Jun → Thu 5 Jun")
      .getByRole("button", { name: "Undo" })
      .click()
    await expect(toast(page, "Undone")).toBeVisible()
    await expect(dayControl(page, "2025-06-05")).toHaveAccessibleName(
      "Open Thursday, June 5: no entry"
    )
    expect(await getEntry(request, "2025-06-05")).toBeNull()
    expect(logsOf(await getEntry(request, "2025-06-04"))).toEqual(logs)
  })

  test("dropping onto an occupied day replaces it, Undo restores both", async ({
    page,
    request,
  }) => {
    // Fri 6 Jun (work) onto Thu 12 Jun (sick)
    const logs = [work("07:30", "16:00", 30, "customer")]
    await clearDays(request, ["2025-06-06", "2025-06-12"])
    await putEntry(request, "2025-06-06", "work", logs)
    await putEntry(request, "2025-06-12", "sick")

    await openJune(page)
    await focusDay(page, "2025-06-06")

    // Hold the day over the target: the row says what letting go will do
    await row(page, "2025-06-06").hover()
    await page.mouse.down()
    const box = (await row(page, "2025-06-12").boundingBox())!
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
    await page.mouse.move(x, y, { steps: 5 })
    // Browsers keep firing dragover while the pointer rests; the first one can
    // land before React has stored the drag source, so wiggle once more
    await page.mouse.move(x + 4, y, { steps: 2 })
    await expect(row(page, "2025-06-12")).toContainText(
      "Move here· replaces Sick"
    )
    await page.mouse.up()

    await expect(toast(page, "Moved Fri 6 Jun → Thu 12 Jun")).toBeVisible()
    await expect(dayControl(page, "2025-06-12")).toHaveAccessibleName(
      "Open Thursday, June 12: Work"
    )
    await expect(dayControl(page, "2025-06-06")).toHaveAccessibleName(
      "Open Friday, June 6: no entry"
    )
    expect(logsOf(await getEntry(request, "2025-06-12"))).toEqual(logs)

    await toast(page, "Moved Fri 6 Jun → Thu 12 Jun")
      .getByRole("button", { name: "Undo" })
      .click()
    await expect(toast(page, "Undone")).toBeVisible()
    await expect(dayControl(page, "2025-06-12")).toHaveAccessibleName(
      "Open Thursday, June 12: Sick"
    )
    await expect(dayControl(page, "2025-06-06")).toHaveAccessibleName(
      "Open Friday, June 6: Work"
    )
    expect((await getEntry(request, "2025-06-12"))?.type).toBe("sick")
    expect(logsOf(await getEntry(request, "2025-06-06"))).toEqual(logs)
  })

  test("holidays and empty days cannot be picked up", async ({ page }) => {
    await openJune(page)
    await focusDay(page, "2025-06-10")
    // Mon 9 Jun Pfingstmontag, Thu 19 Jun Fronleichnam; Sat 7 Jun is empty
    await expect(dayControl(page, "2025-06-09")).toHaveAccessibleName(
      "Open Monday, June 9: Holiday"
    )
    await expect(row(page, "2025-06-09")).toHaveAttribute("draggable", "false")
    await expect(row(page, "2025-06-19")).toHaveAttribute("draggable", "false")
    await expect(row(page, "2025-06-07")).toHaveAttribute("draggable", "false")
  })
})
