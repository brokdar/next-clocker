import { expect, test, type Page } from "@playwright/test"
import {
  clearDays,
  dayControl,
  getEntry,
  openJune,
  putEntry,
  toast,
  work,
} from "./helpers"

// "Apply to date range" in the entry drawer: a non-work type is applied to
// every weekday in the range that has no entry yet. Weekends are skipped, and
// so are public holidays, because they are stored entries.

async function openRangeForm(
  page: Page,
  day: string,
  title: string,
  typeLabel: "Vacation" | "Sick" | "Flextime"
) {
  await openJune(page)
  await dayControl(page, day).click()
  const drawer = page.getByRole("dialog", { name: title })
  await expect(drawer).toBeVisible()
  await drawer.getByLabel("Entry type").click()
  await page.getByRole("option", { name: typeLabel, exact: true }).click()
  await expect(drawer.getByLabel("Entry type")).toHaveText(typeLabel)
  await drawer.getByLabel("Apply to date range").check()
  return drawer
}

test.describe("apply to date range", () => {
  test("vacation skips the weekend, a holiday and an occupied day", async ({
    page,
    request,
  }) => {
    // Thu 19 (Fronleichnam) … Tue 24 Jun, with Mon 23 already worked:
    //   eligible: Fri 20, Tue 24 · weekend: Sat 21, Sun 22 · existing: 19, 23
    const worked = [work("08:00", "16:30", 30, "office")]
    await clearDays(request, ["2025-06-20", "2025-06-23", "2025-06-24"])
    await putEntry(request, "2025-06-23", "work", worked)

    const drawer = await openRangeForm(
      page,
      "2025-06-20",
      "Friday, June 20, 2025",
      "Vacation"
    )
    // The range starts on the opened day
    await expect(drawer.getByLabel("From", { exact: true })).toHaveValue(
      "2025-06-20"
    )
    await expect(drawer.getByLabel("To", { exact: true })).toHaveValue(
      "2025-06-20"
    )

    await drawer.getByLabel("From", { exact: true }).fill("2025-06-19")
    await drawer.getByLabel("To", { exact: true }).fill("2025-06-24")
    await expect(
      drawer.getByText("2 vacation entries will be created")
    ).toContainText("· skipping 4")
    await expect(drawer.getByText("Fri 20 Jun, Tue 24 Jun")).toBeVisible()
    await expect(
      drawer.getByText("2 weekend days, 2 with existing entries")
    ).toBeVisible()

    await drawer.getByRole("button", { name: "Save" }).click()
    await expect(
      toast(page, "Created 2 vacation entries · skipped 4")
    ).toBeVisible()
    await expect(drawer).toBeHidden()

    await expect(dayControl(page, "2025-06-20")).toHaveAccessibleName(
      "Open Friday, June 20: Vacation"
    )
    await expect(dayControl(page, "2025-06-24")).toHaveAccessibleName(
      "Open Tuesday, June 24: Vacation"
    )
    await expect(dayControl(page, "2025-06-19")).toHaveAccessibleName(
      "Open Thursday, June 19: Holiday"
    )
    await expect(dayControl(page, "2025-06-21")).toHaveAccessibleName(
      "Open Saturday, June 21: no entry"
    )
    await expect(dayControl(page, "2025-06-22")).toHaveAccessibleName(
      "Open Sunday, June 22: no entry"
    )
    await expect(dayControl(page, "2025-06-23")).toHaveAccessibleName(
      "Open Monday, June 23: Work"
    )

    expect((await getEntry(request, "2025-06-20"))?.type).toBe("vacation")
    expect((await getEntry(request, "2025-06-24"))?.type).toBe("vacation")
    expect((await getEntry(request, "2025-06-19"))?.type).toBe("holiday")
    expect(await getEntry(request, "2025-06-21")).toBeNull()
    expect(await getEntry(request, "2025-06-22")).toBeNull()
    const untouched = await getEntry(request, "2025-06-23")
    expect(untouched?.type).toBe("work")
    expect(untouched?.logs).toHaveLength(1)
  })

  test("sick leave over a weekend creates only the weekdays", async ({
    page,
    request,
  }) => {
    // Fri 27 … Mon 30 Jun → Fri 27 and Mon 30; Sat 28 and Sun 29 skipped
    await clearDays(request, ["2025-06-27", "2025-06-30"])

    const drawer = await openRangeForm(
      page,
      "2025-06-27",
      "Friday, June 27, 2025",
      "Sick"
    )
    await drawer.getByLabel("To", { exact: true }).fill("2025-06-30")
    await expect(
      drawer.getByText("2 sick entries will be created")
    ).toContainText("· skipping 2")
    await expect(drawer.getByText("Fri 27 Jun, Mon 30 Jun")).toBeVisible()
    await expect(
      drawer.getByText("2 weekend days", { exact: true })
    ).toBeVisible()

    await drawer.getByRole("button", { name: "Save" }).click()
    await expect(
      toast(page, "Created 2 sick entries · skipped 2")
    ).toBeVisible()
    await expect(dayControl(page, "2025-06-27")).toHaveAccessibleName(
      "Open Friday, June 27: Sick"
    )
    await expect(dayControl(page, "2025-06-30")).toHaveAccessibleName(
      "Open Monday, June 30: Sick"
    )
    expect(await getEntry(request, "2025-06-28")).toBeNull()
    expect(await getEntry(request, "2025-06-29")).toBeNull()
  })

  test("flextime over two free weekdays skips nothing", async ({
    page,
    request,
  }) => {
    // Wed 25 … Thu 26 Jun → both
    await clearDays(request, ["2025-06-25", "2025-06-26"])

    const drawer = await openRangeForm(
      page,
      "2025-06-25",
      "Wednesday, June 25, 2025",
      "Flextime"
    )
    await drawer.getByLabel("To", { exact: true }).fill("2025-06-26")
    await expect(
      drawer.getByText("2 flextime entries will be created", { exact: true })
    ).toBeVisible()
    await expect(drawer.getByText("Wed 25 Jun, Thu 26 Jun")).toBeVisible()

    await drawer.getByRole("button", { name: "Save" }).click()
    await expect(
      toast(page, "Created 2 flextime entries").filter({
        hasNotText: "skipped",
      })
    ).toBeVisible()
    await expect(dayControl(page, "2025-06-25")).toHaveAccessibleName(
      "Open Wednesday, June 25: Flex"
    )
    await expect(dayControl(page, "2025-06-26")).toHaveAccessibleName(
      "Open Thursday, June 26: Flex"
    )
  })

  test("a range of only weekend and holiday creates nothing", async ({
    page,
  }) => {
    // Sat 7, Sun 8, Mon 9 Jun (Pfingstmontag): nothing is eligible.
    // Nothing gets saved, so the days stay as seeded.
    const drawer = await openRangeForm(
      page,
      "2025-06-07",
      "Saturday, June 7, 2025",
      "Vacation"
    )
    await drawer.getByLabel("To", { exact: true }).fill("2025-06-09")
    await expect(
      drawer.getByText(
        "No eligible workdays — all 3 days in range are weekends or already have entries."
      )
    ).toBeVisible()

    await drawer.getByRole("button", { name: "Save" }).click()
    await expect(
      toast(
        page,
        "Created 0 entries — all 3 days in range are weekends or already have entries"
      )
    ).toBeVisible()
    await expect(drawer).toBeVisible()
  })

  test("the range option is only offered for new non-work entries", async ({
    page,
  }) => {
    await openJune(page)
    // Seeded holiday: an existing entry, so no range option
    await dayControl(page, "2025-06-09").click()
    const drawer = page.getByRole("dialog", { name: "Monday, June 9, 2025" })
    await expect(drawer).toBeVisible()
    await expect(drawer.getByLabel("Entry type")).toHaveText("Holiday")
    await expect(drawer.getByLabel("Apply to date range")).toHaveCount(0)
    await page.keyboard.press("Escape")
    await expect(drawer).toBeHidden()

    // Empty Sunday 1 Jun: work by default, no range option until switched
    await dayControl(page, "2025-06-01").click()
    const empty = page.getByRole("dialog", { name: "Sunday, June 1, 2025" })
    await expect(empty.getByLabel("Entry type")).toHaveText("Work")
    await expect(empty.getByLabel("Apply to date range")).toHaveCount(0)
    await empty.getByLabel("Entry type").click()
    await page.getByRole("option", { name: "Sick", exact: true }).click()
    await expect(empty.getByLabel("Apply to date range")).toBeVisible()
  })
})

test.describe("vacation preview API", () => {
  test("lists free weekdays, skipping weekends, holidays and entries", async ({
    request,
  }) => {
    // Wed 1 … Mon 6 Oct 2025: Fri 3 is Tag der Deutschen Einheit, 4/5 weekend
    const oct = await request.get(
      "/api/entries/batch/vacation/preview?start_date=2025-10-01&end_date=2025-10-06"
    )
    expect(oct.status()).toBe(200)
    expect(await oct.json()).toEqual({
      availableDates: ["2025-10-01", "2025-10-02", "2025-10-06"],
      availableCount: 3,
    })

    // Sat 7 … Mon 9 Jun: weekend + Pfingstmontag
    const june = await request.get(
      "/api/entries/batch/vacation/preview?start_date=2025-06-07&end_date=2025-06-09"
    )
    expect(await june.json()).toEqual({ availableDates: [], availableCount: 0 })

    // Invalid requests
    const reversed = await request.get(
      "/api/entries/batch/vacation/preview?start_date=2025-06-10&end_date=2025-06-09"
    )
    expect(reversed.status()).toBe(400)
    const missing = await request.get(
      "/api/entries/batch/vacation/preview?start_date=2025-06-10"
    )
    expect(missing.status()).toBe(400)
  })

  test("an occupied weekday is not available", async ({ request }) => {
    // Mon 16 … Tue 17 Jun with Tue 17 occupied
    await clearDays(request, ["2025-06-16", "2025-06-17"])
    await putEntry(request, "2025-06-17", "sick")
    const res = await request.get(
      "/api/entries/batch/vacation/preview?start_date=2025-06-16&end_date=2025-06-17"
    )
    expect(await res.json()).toEqual({
      availableDates: ["2025-06-16"],
      availableCount: 1,
    })
    await clearDays(request, ["2025-06-17"])
  })
})
