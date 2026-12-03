import { expect, test } from "@playwright/test"
import {
  clearDays,
  dayControl,
  focusDay,
  getEntry,
  logsOf,
  openJune,
  putEntry,
  toast,
  work,
} from "./helpers"

test.describe("keyboard row navigation", () => {
  test("arrow keys step through the days and stop at the month's ends", async ({
    page,
  }) => {
    await openJune(page)
    await focusDay(page, "2025-06-26")

    await page.keyboard.press("ArrowDown")
    await expect(dayControl(page, "2025-06-27")).toBeFocused()
    // Weekends are rows too
    await page.keyboard.press("ArrowDown")
    await expect(dayControl(page, "2025-06-28")).toBeFocused()
    await page.keyboard.press("ArrowUp")
    await page.keyboard.press("ArrowUp")
    await expect(dayControl(page, "2025-06-26")).toBeFocused()

    // Roving tabindex: only the focused row is a tab stop
    await expect(dayControl(page, "2025-06-26")).toHaveAttribute(
      "tabindex",
      "0"
    )
    await expect(dayControl(page, "2025-06-27")).toHaveAttribute(
      "tabindex",
      "-1"
    )

    await focusDay(page, "2025-06-30")
    await page.keyboard.press("ArrowDown")
    await expect(dayControl(page, "2025-06-30")).toBeFocused()

    await focusDay(page, "2025-06-02")
    await page.keyboard.press("ArrowUp")
    await expect(dayControl(page, "2025-06-01")).toBeFocused()
    await page.keyboard.press("ArrowUp")
    await expect(dayControl(page, "2025-06-01")).toBeFocused()
  })

  test("Enter opens the drawer for the focused day, Escape returns to it", async ({
    page,
  }) => {
    await openJune(page)
    await focusDay(page, "2025-06-25")
    await page.keyboard.press("ArrowDown")
    await expect(dayControl(page, "2025-06-26")).toBeFocused()

    await page.keyboard.press("Enter")
    const drawer = page.getByRole("dialog", {
      name: "Thursday, June 26, 2025",
    })
    await expect(drawer).toBeVisible()
    await expect(drawer.getByLabel("Entry type")).toBeVisible()

    await page.keyboard.press("Escape")
    await expect(drawer).toBeHidden()
    await expect(dayControl(page, "2025-06-26")).toBeFocused()

    // Space opens it too
    await page.keyboard.press(" ")
    await expect(drawer).toBeVisible()
  })
})

test.describe("cut, copy and paste", () => {
  test("Ctrl+X then Ctrl+V moves a day, the cut can only be pasted once", async ({
    page,
    request,
  }) => {
    // Wed 11 Jun (vacation) → Fri 13 Jun
    await clearDays(request, ["2025-06-11", "2025-06-13"])
    await putEntry(request, "2025-06-11", "vacation")

    await openJune(page)
    await focusDay(page, "2025-06-11")
    await page.keyboard.press("Control+x")
    await expect(
      toast(page, "Cut Wed 11 Jun: paste on another day to move it")
    ).toBeVisible()

    await focusDay(page, "2025-06-13")
    await page.keyboard.press("Control+v")
    await expect(toast(page, "Moved Wed 11 Jun → Fri 13 Jun")).toBeVisible()
    await expect(dayControl(page, "2025-06-11")).toHaveAccessibleName(
      "Open Wednesday, June 11: no entry"
    )
    await expect(dayControl(page, "2025-06-13")).toHaveAccessibleName(
      "Open Friday, June 13: Vacation"
    )
    expect(await getEntry(request, "2025-06-11")).toBeNull()
    expect((await getEntry(request, "2025-06-13"))?.type).toBe("vacation")

    // The cut entry has left its day: pasting again has nothing to paste
    await focusDay(page, "2025-06-13")
    await page.keyboard.press("Control+v")
    await expect(
      toast(page, "Nothing to paste. Copy (Ctrl+C) or cut (Ctrl+X) a day first")
    ).toBeVisible()

    await toast(page, "Moved Wed 11 Jun → Fri 13 Jun")
      .getByRole("button", { name: "Undo" })
      .click()
    await expect(toast(page, "Undone")).toBeVisible()
    await expect(dayControl(page, "2025-06-11")).toHaveAccessibleName(
      "Open Wednesday, June 11: Vacation"
    )
    await expect(dayControl(page, "2025-06-13")).toHaveAccessibleName(
      "Open Friday, June 13: no entry"
    )
  })

  test("Ctrl+V onto an occupied day replaces it, Undo restores it", async ({
    page,
    request,
  }) => {
    // Mon 16 Jun (flextime) copied onto Tue 17 Jun (work)
    const targetLogs = [work("08:00", "16:30", 30, "home")]
    await clearDays(request, ["2025-06-16", "2025-06-17"])
    await putEntry(request, "2025-06-16", "flextime")
    await putEntry(request, "2025-06-17", "work", targetLogs)

    await openJune(page)
    await focusDay(page, "2025-06-16")
    await page.keyboard.press("Control+c")
    await expect(toast(page, "Copied Mon 16 Jun")).toBeVisible()

    // Pasting onto the copied day itself is refused
    await page.keyboard.press("Control+v")
    await expect(
      toast(page, "Pick a different day to paste onto")
    ).toBeVisible()

    await focusDay(page, "2025-06-17")
    await page.keyboard.press("Control+v")
    await expect(toast(page, "Copied Mon 16 Jun → Tue 17 Jun")).toBeVisible()
    await expect(dayControl(page, "2025-06-17")).toHaveAccessibleName(
      "Open Tuesday, June 17: Flex"
    )
    await expect(dayControl(page, "2025-06-16")).toHaveAccessibleName(
      "Open Monday, June 16: Flex"
    )
    const replaced = await getEntry(request, "2025-06-17")
    expect(replaced?.type).toBe("flextime")
    expect(logsOf(replaced)).toEqual([])

    await toast(page, "Copied Mon 16 Jun → Tue 17 Jun")
      .getByRole("button", { name: "Undo" })
      .click()
    await expect(toast(page, "Undone")).toBeVisible()
    await expect(dayControl(page, "2025-06-17")).toHaveAccessibleName(
      "Open Tuesday, June 17: Work"
    )
    const restored = await getEntry(request, "2025-06-17")
    expect(restored?.type).toBe("work")
    expect(logsOf(restored)).toEqual(targetLogs)
    expect((await getEntry(request, "2025-06-16"))?.type).toBe("flextime")
  })

  test("a copy on the clipboard can be pasted more than once", async ({
    page,
    request,
  }) => {
    // Tue 24 Jun (sick) pasted onto Wed 25 and Thu 26 Jun
    await clearDays(request, ["2025-06-24", "2025-06-25", "2025-06-26"])
    await putEntry(request, "2025-06-24", "sick")

    await openJune(page)
    await focusDay(page, "2025-06-24")
    await page.keyboard.press("Control+c")
    await expect(toast(page, "Copied Tue 24 Jun")).toBeVisible()

    await focusDay(page, "2025-06-25")
    await page.keyboard.press("Control+v")
    await expect(dayControl(page, "2025-06-25")).toHaveAccessibleName(
      "Open Wednesday, June 25: Sick"
    )
    await focusDay(page, "2025-06-26")
    await page.keyboard.press("Control+v")
    await expect(dayControl(page, "2025-06-26")).toHaveAccessibleName(
      "Open Thursday, June 26: Sick"
    )
    expect((await getEntry(request, "2025-06-24"))?.type).toBe("sick")

    await clearDays(request, ["2025-06-24", "2025-06-25", "2025-06-26"])
  })

  test("copying or cutting an empty day is refused", async ({
    page,
    request,
  }) => {
    await clearDays(request, ["2025-06-27"])
    await openJune(page)
    await focusDay(page, "2025-06-27")
    await page.keyboard.press("Control+c")
    await expect(toast(page, "Nothing to copy on Fri 27 Jun")).toBeVisible()
    await page.keyboard.press("Control+x")
    await expect(toast(page, "Nothing to cut on Fri 27 Jun")).toBeVisible()
  })
})

test.describe("public holidays", () => {
  test("a holiday can be copied with Ctrl+C/V, Undo removes the copy", async ({
    page,
    request,
  }) => {
    // Pfingstmontag (Mon 9 Jun) onto Tue 10 Jun
    await clearDays(request, ["2025-06-10"])

    await openJune(page)
    await focusDay(page, "2025-06-09")
    await page.keyboard.press("Control+c")
    await expect(toast(page, "Copied Mon 9 Jun")).toBeVisible()

    await focusDay(page, "2025-06-10")
    await page.keyboard.press("Control+v")
    await expect(toast(page, "Copied Mon 9 Jun → Tue 10 Jun")).toBeVisible()
    await expect(dayControl(page, "2025-06-10")).toHaveAccessibleName(
      "Open Tuesday, June 10: Holiday"
    )
    await expect(dayControl(page, "2025-06-09")).toHaveAccessibleName(
      "Open Monday, June 9: Holiday"
    )
    expect((await getEntry(request, "2025-06-10"))?.type).toBe("holiday")

    await toast(page, "Copied Mon 9 Jun → Tue 10 Jun")
      .getByRole("button", { name: "Undo" })
      .click()
    await expect(toast(page, "Undone")).toBeVisible()
    await expect(dayControl(page, "2025-06-10")).toHaveAccessibleName(
      "Open Tuesday, June 10: no entry"
    )
    expect(await getEntry(request, "2025-06-10")).toBeNull()
  })

  test("a holiday cannot be cut, and its drawer offers Copy but not Move", async ({
    page,
  }) => {
    await openJune(page)
    await focusDay(page, "2025-06-19")
    await page.keyboard.press("Control+x")
    await expect(
      toast(page, "Public holidays stay on their date. Copy it instead.")
    ).toBeVisible()
    // Nothing was put on the clipboard: Ctrl+V has nothing to paste
    await focusDay(page, "2025-06-20")
    await page.keyboard.press("Control+v")
    await expect(
      toast(page, "Nothing to paste. Copy (Ctrl+C) or cut (Ctrl+X) a day first")
    ).toBeVisible()
    await expect(dayControl(page, "2025-06-19")).toHaveAccessibleName(
      "Open Thursday, June 19: Holiday"
    )

    await focusDay(page, "2025-06-19")
    await page.keyboard.press("Enter")
    const drawer = page.getByRole("dialog", {
      name: "Thursday, June 19, 2025",
    })
    await expect(drawer).toBeVisible()
    await drawer.getByLabel("Move or copy to").fill("2025-06-20")
    await expect(drawer.getByRole("button", { name: "Move" })).toBeDisabled()
    await expect(drawer.getByRole("button", { name: "Copy" })).toBeEnabled()
    await expect(
      drawer.getByText("Public holidays stay on their date, but can be copied.")
    ).toBeVisible()
  })
})

test.describe("Delete key", () => {
  test("asks for confirmation; Cancel keeps the day, Delete removes it", async ({
    page,
    request,
  }) => {
    await clearDays(request, ["2025-06-18"])
    await putEntry(request, "2025-06-18", "work", [
      work("09:00", "17:30", 30, "office"),
    ])

    await openJune(page)
    await focusDay(page, "2025-06-18")
    await page.keyboard.press("Delete")
    const confirm = page.getByRole("alertdialog", { name: "Delete entry?" })
    await expect(confirm).toBeVisible()
    await expect(confirm).toContainText("Wed 18 Jun")
    await confirm.getByRole("button", { name: "Cancel" }).click()
    await expect(confirm).toBeHidden()
    expect((await getEntry(request, "2025-06-18"))?.type).toBe("work")

    await focusDay(page, "2025-06-18")
    await page.keyboard.press("Delete")
    await expect(confirm).toBeVisible()
    await confirm.getByRole("button", { name: "Delete" }).click()

    await expect(toast(page, "Deleted Wed 18 Jun")).toBeVisible()
    await expect(dayControl(page, "2025-06-18")).toHaveAccessibleName(
      "Open Wednesday, June 18: no entry"
    )
    expect(await getEntry(request, "2025-06-18")).toBeNull()
  })

  test("on an empty day there is nothing to delete", async ({
    page,
    request,
  }) => {
    await clearDays(request, ["2025-06-30"])
    await openJune(page)
    await focusDay(page, "2025-06-30")
    await page.keyboard.press("Delete")
    await expect(toast(page, "No entry to delete on this day")).toBeVisible()
    await expect(page.getByRole("alertdialog")).toHaveCount(0)
  })
})
