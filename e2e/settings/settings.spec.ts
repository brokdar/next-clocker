import { expect, test } from "@playwright/test"
import { DEFAULT_SETTINGS } from "@/lib/types"
import {
  calendarRow,
  expectSetting,
  fillAndSave,
  hoursBox,
  minutesBox,
  nextSettingsSave,
  putEntry,
  restoreDefaultSettings,
  saveIndicator,
  setSetting,
} from "./helpers"

// Settings persistence and validation. Every test leaves the settings at
// DEFAULT_SETTINGS (state BW) again, so the order of tests doesn't matter.

test.afterEach(async ({ page }) => {
  await restoreDefaultSettings(page)
})

test.describe("settings form", () => {
  test("starts with the default rules", async ({ page }) => {
    await page.goto("/settings")
    for (const [key, value] of [
      ["standardWorkMinutes", 480],
      ["maxWorkMinutes", 600],
      ["minBreakThreshold", 360],
      ["minBreakDuration", 30],
      ["maxBreakThreshold", 540],
      ["maxBreakDuration", 45],
      ["minRestPeriod", 660],
      ["defaultPauseMinutes", 45],
    ] as const) {
      await expectSetting(page, key, value)
    }
    await expect(
      page.getByRole("combobox", { name: "Federal state" })
    ).toHaveText("Baden-Württemberg")
  })

  test("changed rules persist after a reload", async ({ page }) => {
    await page.goto("/settings")
    const changed = {
      standardWorkMinutes: 450, // 7:30
      maxWorkMinutes: 585, // 9:45
      minBreakThreshold: 315, // 5:15
      minBreakDuration: 20,
      maxBreakThreshold: 510, // 8:30
      maxBreakDuration: 40,
      minRestPeriod: 720, // 12:00
      defaultPauseMinutes: 25,
    } as const
    for (const [key, value] of Object.entries(changed)) {
      await setSetting(page, key as keyof typeof changed, value)
    }
    await expect(saveIndicator(page)).toHaveText("Saved")

    await page.reload()
    for (const [key, value] of Object.entries(changed)) {
      await expectSetting(page, key as keyof typeof changed, value)
    }
  })

  test("hour fields clamp to 23 on blur", async ({ page }) => {
    await page.goto("/settings")
    const hours = hoursBox(page, "minRestPeriod")
    // While typing, 30h = 1800 min is sent and rejected (max 1440)
    await fillAndSave(page, hours, 30)
    await expect(saveIndicator(page)).toHaveText("Failed to save")
    // Leaving the field clamps it to 23h, which saves
    const saved = nextSettingsSave(page)
    await hours.blur()
    await saved
    await expect(hours).toHaveValue("23")
    await expect(saveIndicator(page)).toHaveText("Saved")
    await page.reload()
    await expectSetting(page, "minRestPeriod", 23 * 60)
  })
})

test.describe("settings validation", () => {
  test("a standard day longer than the maximum day is rejected", async ({
    page,
  }) => {
    await page.goto("/settings")
    await fillAndSave(page, hoursBox(page, "standardWorkMinutes"), 11)
    await expect(saveIndicator(page)).toHaveText("Failed to save")
    await expect(
      page.getByText("Max work hours must be >= standard work hours")
    ).toBeVisible()

    await page.reload()
    await expectSetting(
      page,
      "standardWorkMinutes",
      DEFAULT_SETTINGS.standardWorkMinutes
    )
  })

  test("a short-day threshold above the long-day threshold is rejected", async ({
    page,
  }) => {
    await page.goto("/settings")
    // 10h after which 30min are due, but the long-day rule kicks in at 9h
    await fillAndSave(page, hoursBox(page, "minBreakThreshold"), 10)
    await expect(saveIndicator(page)).toHaveText("Failed to save")
    await expect(
      page.getByText("Max break threshold must be >= min break threshold")
    ).toBeVisible()

    await page.reload()
    await expectSetting(
      page,
      "minBreakThreshold",
      DEFAULT_SETTINGS.minBreakThreshold
    )
  })

  test("a default pause over 120 minutes is rejected", async ({ page }) => {
    await page.goto("/settings")
    await fillAndSave(page, minutesBox(page, "defaultPauseMinutes"), 150)
    await expect(saveIndicator(page)).toHaveText("Failed to save")
    await expect(page.getByText(/<=\s?120/)).toBeVisible()

    await page.reload()
    await expectSetting(page, "defaultPauseMinutes", 45)
  })

  test("a zero-length standard day is rejected", async ({ page }) => {
    await page.goto("/settings")
    await fillAndSave(page, hoursBox(page, "standardWorkMinutes"), 0)
    await expect(saveIndicator(page)).toHaveText("Failed to save")
    await expect(page.getByText(/>=\s?1\b/)).toBeVisible()

    await page.reload()
    await expectSetting(page, "standardWorkMinutes", 480)
  })
})

// ── Settings change behavior (fixture month 2025-07, owned by this chunk) ──
//
// July 2025 has no BW holidays. Entries (default rules, 8h day):
//   07-01 Tue 08:00–16:30, 30 pause → 480 min → ±0      (break 30 ok)
//   07-02 Wed 08:00–13:30,  0 pause → 330 min → −150    (< 6h, no break due)
//   07-03 Thu 08:00–18:00, 45 pause → 555 min → +75     (≥ 9h, 45 ok, ≤ 10h)
//   07-04 Fri 06:00–14:00, 30 pause → 450 min → −30     (rest 18:00→06:00 = 12h)
//   month: −105 → "-01:45", no compliance issues
// 07-07 Mon stays empty (default pause check).
test.describe("settings change behavior", () => {
  test.beforeEach(async ({ request }) => {
    const work = (start: string, end: string, pause: number) => ({
      type: "work" as const,
      start,
      end,
      pause,
      countsAsWork: false,
      location: "office" as const,
    })
    await putEntry(request, {
      day: "2025-07-01",
      type: "work",
      logs: [work("08:00", "16:30", 30)],
    })
    await putEntry(request, {
      day: "2025-07-02",
      type: "work",
      logs: [work("08:00", "13:30", 0)],
    })
    await putEntry(request, {
      day: "2025-07-03",
      type: "work",
      logs: [work("08:00", "18:00", 45)],
    })
    await putEntry(request, {
      day: "2025-07-04",
      type: "work",
      logs: [work("06:00", "14:00", 30)],
    })
  })

  const flextimeStatus = (page: import("@playwright/test").Page) =>
    page.getByRole("region", { name: "Monthly flextime balance" })

  test("default rules: July has no compliance issues", async ({ page }) => {
    await page.goto("/calendar/2025/7")
    await expect(calendarRow(page, "2025-07-01")).toContainText("00:00")
    await expect(calendarRow(page, "2025-07-02")).toContainText("-02:30")
    await expect(calendarRow(page, "2025-07-03")).toContainText("+01:15")
    await expect(calendarRow(page, "2025-07-04")).toContainText("-00:30")
    await expect(flextimeStatus(page)).toContainText("-01:45")
    await expect(
      page.getByRole("region", { name: "Compliance issues" })
    ).toHaveCount(0)
  })

  test("a 7h standard day changes the daily and monthly flextime", async ({
    page,
  }) => {
    await page.goto("/settings")
    await setSetting(page, "standardWorkMinutes", 7 * 60)
    await expect(saveIndicator(page)).toHaveText("Saved")

    // 480−420 = +60, 330−420 = −90, 555−420 = +135, 450−420 = +30 → +135
    await page.goto("/calendar/2025/7")
    await expect(calendarRow(page, "2025-07-01")).toContainText("+01:00")
    await expect(calendarRow(page, "2025-07-02")).toContainText("-01:30")
    await expect(calendarRow(page, "2025-07-03")).toContainText("+02:15")
    await expect(calendarRow(page, "2025-07-04")).toContainText("+00:30")
    await expect(flextimeStatus(page)).toContainText("+02:15")
    await expect(
      page.getByRole("region", { name: "Monthly summary" })
    ).toContainText("+02:15")

    // The drawer's day total uses the same target
    await calendarRow(page, "2025-07-01").click()
    const drawer = page.getByRole("dialog", { name: "Tuesday, July 1, 2025" })
    await expect(drawer).toBeVisible()
    await expect(drawer.getByText("+01:00")).toBeVisible()
  })

  test("a lower short-day break threshold flags a day without break", async ({
    page,
  }) => {
    await page.goto("/settings")
    // 330 min ≥ 300 min threshold, 0 min break < 30 min → violation on 07-02
    await setSetting(page, "minBreakThreshold", 5 * 60)
    await expect(saveIndicator(page)).toHaveText("Saved")

    await page.goto("/calendar/2025/7")
    const banner = page.getByRole("region", { name: "Compliance issues" })
    await expect(banner).toContainText("1 compliance issue")
    await banner.getByRole("button", { name: "1 compliance issue" }).click()
    await expect(banner.getByRole("listitem")).toHaveText(
      /2025-07-02\s*—\s*Insufficient break time/
    )
    await expect(
      calendarRow(page, "2025-07-02").getByRole("button", {
        name: "Open Wednesday, July 2: Work, compliance issue",
      })
    ).toBeVisible()
  })

  test("a longer rest period flags a short night", async ({ page }) => {
    await page.goto("/settings")
    // 18:00 → 06:00 = 720 min < 750 min → violation on 07-04
    await setSetting(page, "minRestPeriod", 12 * 60 + 30)
    await expect(saveIndicator(page)).toHaveText("Saved")

    await page.goto("/calendar/2025/7")
    const banner = page.getByRole("region", { name: "Compliance issues" })
    await banner.getByRole("button", { name: "1 compliance issue" }).click()
    await expect(banner.getByRole("listitem")).toHaveText(
      /2025-07-04\s*—\s*Insufficient rest period/
    )
  })

  test("a lower maximum day flags a long day", async ({ page }) => {
    await page.goto("/settings")
    // 555 min > 540 min → violation on 07-03
    await setSetting(page, "maxWorkMinutes", 9 * 60)
    await expect(saveIndicator(page)).toHaveText("Saved")

    await page.goto("/calendar/2025/7")
    const banner = page.getByRole("region", { name: "Compliance issues" })
    await banner.getByRole("button", { name: "1 compliance issue" }).click()
    await expect(banner.getByRole("listitem")).toHaveText(
      /2025-07-03\s*—\s*Max work hours exceeded/
    )
  })

  test("the default pause pre-fills a new time log", async ({ page }) => {
    await page.goto("/settings")
    await setSetting(page, "defaultPauseMinutes", 20)
    await expect(saveIndicator(page)).toHaveText("Saved")

    await page.goto("/calendar/2025/7")
    await calendarRow(page, "2025-07-07").click()
    const drawer = page.getByRole("dialog", { name: "Monday, July 7, 2025" })
    await drawer.getByRole("button", { name: "Add time log" }).click()
    await expect(drawer.getByLabel("Pause (min)")).toHaveValue("20")
  })
})
