import { expect, test } from "@playwright/test"
import { EXPECTED } from "../fixtures/data"
import {
  dayRow,
  durationCell,
  flextimeCell,
  hhmm,
  signed,
  summaryMetric,
} from "./helpers"

// Reference months 2025-01 and 2025-02 are READ-ONLY: this chunk only looks.

const STANDARD_DAY = 480

/**
 * Work days of the reference data with their hand-derived worked minutes
 * (work logs + travel only when it counts as work, minus pauses) and the
 * resulting delta against the 8h standard day.
 */
const WORK_DAYS = {
  january: [
    { day: "2025-01-02", worked: 480, delta: 0 },
    { day: "2025-01-03", worked: 540, delta: 60 },
    { day: "2025-01-07", worked: 450, delta: -30 },
    // 120 min travel with countsAsWork: false → not part of the 480
    { day: "2025-01-08", worked: 480, delta: 0 },
    { day: "2025-01-14", worked: 645, delta: 165 },
    { day: "2025-01-15", worked: 480, delta: 0 },
  ],
  february: [
    { day: "2025-02-03", worked: 510, delta: 30 },
    { day: "2025-02-04", worked: 480, delta: 0 },
    // 420 min work + 90 min travel that counts as work
    { day: "2025-02-05", worked: 510, delta: 30 },
    { day: "2025-02-10", worked: 330, delta: -150 },
  ],
}

/** Days with an entry but no time logs: no duration, no per-day delta. */
const NON_WORK_DAYS = {
  january: [
    { day: "2025-01-01", badge: "Holiday" },
    { day: "2025-01-06", badge: "Holiday" },
    { day: "2025-01-09", badge: "Vacation" },
    { day: "2025-01-10", badge: "Sick" },
    { day: "2025-01-13", badge: "Flex" },
  ],
  february: [
    { day: "2025-02-06", badge: "Vacation" },
    { day: "2025-02-07", badge: "Vacation" },
  ],
}

test.describe("hand-derived data is self-consistent", () => {
  test("per-day deltas add up to the expected monthly balances", () => {
    const sum = (days: { delta: number }[]) =>
      days.reduce((total, d) => total + d.delta, 0)
    const worked = (days: { worked: number }[]) =>
      days.reduce((total, d) => total + d.worked, 0)

    // A flextime day books a full standard day off the balance
    expect(
      sum(WORK_DAYS.january) - EXPECTED.january.flexDays * STANDARD_DAY
    ).toBe(EXPECTED.january.flextimeMinutes)
    expect(sum(WORK_DAYS.february)).toBe(EXPECTED.february.flextimeMinutes)
    expect(worked(WORK_DAYS.january)).toBe(EXPECTED.january.workedMinutes)
    expect(worked(WORK_DAYS.february)).toBe(EXPECTED.february.workedMinutes)
    expect(
      EXPECTED.january.flextimeMinutes + EXPECTED.february.flextimeMinutes
    ).toBe(EXPECTED.year.flextimeMinutes)
  })
})

test.describe("January 2025", () => {
  const expected = EXPECTED.january

  test.beforeEach(async ({ page }) => {
    await page.goto("/calendar/2025/1")
  })

  test("flextime status shows the monthly balance", async ({ page }) => {
    const status = page.getByRole("region", {
      name: "Monthly flextime balance",
    })
    await expect(status).toContainText("Flextime")
    await expect(status).toContainText(signed(expected.flextimeMinutes))
    await expect(status).toContainText("-04:45")
  })

  test("monthly summary shows the hand-derived totals", async ({ page }) => {
    await expect(summaryMetric(page, "Net Flextime")).toHaveText("-04:45")
    await expect(summaryMetric(page, "Net Flextime")).toHaveText(
      signed(expected.flextimeMinutes)
    )
    await expect(summaryMetric(page, "Total Work Hours")).toHaveText(
      hhmm(expected.workedMinutes)
    )
    await expect(summaryMetric(page, "Total Work Hours")).toHaveText("51:15")
    await expect(summaryMetric(page, "Work Days")).toHaveText(
      String(expected.workDays)
    )
    await expect(summaryMetric(page, "Vacation")).toHaveText(
      String(expected.vacation)
    )
    await expect(summaryMetric(page, "Sick")).toHaveText(String(expected.sick))
    await expect(summaryMetric(page, "Flex Days")).toHaveText(
      String(expected.flexDays)
    )
  })

  test("monthly summary splits work days by location", async ({ page }) => {
    // office: 01-02, 01-07, 01-14 · home: 01-03, 01-15 · customer: 01-08
    await expect(summaryMetric(page, "Home Office")).toHaveText("2")
    await expect(summaryMetric(page, "Office")).toHaveText("3")
    await expect(summaryMetric(page, "Customer")).toHaveText("1")
  })

  test("travel that does not count as work is commute", async ({ page }) => {
    // 01-08 17:00–19:00, countsAsWork: false
    await expect(summaryMetric(page, "Commute")).toHaveText("02:00")
    await expect(durationCell(page, "2025-01-08")).toHaveText("08:00")
    await expect(flextimeCell(page, "2025-01-08")).toHaveText("00:00")
  })

  test("work rows show duration and per-day flextime", async ({ page }) => {
    for (const { day, worked, delta } of WORK_DAYS.january) {
      await expect(
        dayRow(page, day).getByText("Work", { exact: true })
      ).toBeVisible()
      await expect(durationCell(page, day), day).toHaveText(hhmm(worked))
      await expect(flextimeCell(page, day), day).toHaveText(signed(delta))
    }
    // Spelled out once, so a broken formatter can't hide behind hhmm()
    await expect(flextimeCell(page, "2025-01-03")).toHaveText("+01:00")
    await expect(flextimeCell(page, "2025-01-07")).toHaveText("-00:30")
    await expect(flextimeCell(page, "2025-01-14")).toHaveText("+02:45")
  })

  test("non-work rows show their type and no delta", async ({ page }) => {
    for (const { day, badge } of NON_WORK_DAYS.january) {
      await expect(dayRow(page, day).getByRole("cell").nth(1), day).toHaveText(
        badge
      )
      await expect(durationCell(page, day), day).toHaveText("—")
      // The flextime day's −8h is booked on the month, not on the row
      await expect(flextimeCell(page, day), day).toHaveText("")
    }
  })

  test("days without an entry stay empty", async ({ page }) => {
    // 01-04 Saturday, 01-20 Monday without entry
    for (const day of ["2025-01-04", "2025-01-20"]) {
      await expect(dayRow(page, day).getByRole("cell").nth(1), day).toHaveText(
        "—"
      )
      await expect(flextimeCell(page, day), day).toHaveText("")
    }
    await expect(
      dayRow(page, "2025-01-20").getByRole("button", {
        name: "Open Monday, January 20: no entry",
      })
    ).toBeVisible()
  })

  test("the 10h+ day on 2025-01-14 is flagged", async ({ page }) => {
    await expect(
      dayRow(page, "2025-01-14").getByRole("button", {
        name: "Open Tuesday, January 14: Work, compliance issue",
      })
    ).toBeVisible()

    const banner = page.getByRole("region", { name: "Compliance issues" })
    await banner.getByRole("button").click()
    await expect(
      banner.getByRole("listitem").filter({ hasText: "2025-01-14" })
    ).toHaveText(/Max work hours exceeded/)
  })

  test("days within ArbZG limits are not flagged", async ({ page }) => {
    // 01-15: 8h with 45 min break, 13.5h rest after 01-14's 18:30
    for (const [day, label] of [
      ["2025-01-02", "Thursday, January 2"],
      ["2025-01-07", "Tuesday, January 7"],
      ["2025-01-08", "Wednesday, January 8"],
      ["2025-01-15", "Wednesday, January 15"],
    ]) {
      await expect(
        dayRow(page, day).locator("[data-row-focus]")
      ).toHaveAccessibleName(`Open ${label}: Work`)
    }
  })

  // ArbZG §4: 30 min break for "more than 6 up to 9 hours", 45 min only for
  // "more than 9 hours". 2025-01-03 is exactly 9h (540 min) with 30 min, which
  // is compliant, and EXPECTED.january.violations is 1. The app checks
  // `dailyWork >= maxBreakThreshold` (lib/services/statistics.ts:298) and
  // flags 01-03 with "Insufficient break time".
  test.fixme("exactly 9h with a 30 min break is compliant (2025-01-03)", async ({
    page,
  }) => {
    await expect(
      dayRow(page, "2025-01-03").locator("[data-row-focus]")
    ).toHaveAccessibleName("Open Friday, January 3: Work")
    await expect(
      page
        .getByRole("region", { name: "Compliance issues" })
        .getByRole("button")
    ).toHaveText(`${expected.violations} compliance issue`)
    await expect(summaryMetric(page, "Violations")).toHaveText(
      String(expected.violations)
    )
  })
})

test.describe("February 2025", () => {
  const expected = EXPECTED.february

  test.beforeEach(async ({ page }) => {
    await page.goto("/calendar/2025/2")
  })

  test("flextime status shows the monthly balance", async ({ page }) => {
    const status = page.getByRole("region", {
      name: "Monthly flextime balance",
    })
    await expect(status).toContainText(signed(expected.flextimeMinutes))
    await expect(status).toContainText("-01:30")
  })

  test("monthly summary shows the hand-derived totals", async ({ page }) => {
    await expect(summaryMetric(page, "Net Flextime")).toHaveText("-01:30")
    await expect(summaryMetric(page, "Total Work Hours")).toHaveText(
      hhmm(expected.workedMinutes)
    )
    await expect(summaryMetric(page, "Total Work Hours")).toHaveText("30:30")
    await expect(summaryMetric(page, "Work Days")).toHaveText(
      String(expected.workDays)
    )
    await expect(summaryMetric(page, "Vacation")).toHaveText(
      String(expected.vacation)
    )
    await expect(summaryMetric(page, "Sick")).toHaveText(String(expected.sick))
    await expect(summaryMetric(page, "Flex Days")).toHaveText(
      String(expected.flexDays)
    )
    // office: 02-03, 02-10 · home: 02-04 · customer: 02-05
    await expect(summaryMetric(page, "Home Office")).toHaveText("1")
    await expect(summaryMetric(page, "Office")).toHaveText("2")
    await expect(summaryMetric(page, "Customer")).toHaveText("1")
  })

  test("travel that counts as work adds to the day", async ({ page }) => {
    // 02-05: 420 min work + 90 min counted travel → 510 → +30
    await expect(durationCell(page, "2025-02-05")).toHaveText("08:30")
    await expect(flextimeCell(page, "2025-02-05")).toHaveText("+00:30")
    // Counted travel is work time, not commute
    await expect(summaryMetric(page, "Commute")).toHaveText("00:00")
  })

  test("work rows show duration and per-day flextime", async ({ page }) => {
    for (const { day, worked, delta } of WORK_DAYS.february) {
      await expect(durationCell(page, day), day).toHaveText(hhmm(worked))
      await expect(flextimeCell(page, day), day).toHaveText(signed(delta))
    }
    await expect(flextimeCell(page, "2025-02-10")).toHaveText("-02:30")
    for (const { day, badge } of NON_WORK_DAYS.february) {
      await expect(dayRow(page, day).getByRole("cell").nth(1), day).toHaveText(
        badge
      )
      await expect(flextimeCell(page, day), day).toHaveText("")
    }
  })

  test("a compliant month shows no violations", async ({ page }) => {
    expect(expected.violations).toBe(0)
    await expect(page.getByRole("table")).toBeVisible()
    await expect(
      page.getByRole("region", { name: "Compliance issues" })
    ).toHaveCount(0)
    await expect(
      page
        .getByRole("region", { name: "Monthly summary" })
        .getByText("Violations", { exact: true })
    ).toHaveCount(0)
    await expect(
      page.getByRole("button", { name: /compliance issue/ })
    ).toHaveCount(0)
  })
})
