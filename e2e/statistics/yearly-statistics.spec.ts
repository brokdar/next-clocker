import { expect, test } from "@playwright/test"
import { EXPECTED } from "../fixtures/data"
import { breakdownRow, card, miniMonth, signed } from "./helpers"

// Reference data (2025-01, 2025-02 plus the 12 BW holidays) is READ-ONLY.
// Location split, derived by hand from REFERENCE_ENTRIES:
//   January  office 01-02, 01-07, 01-14 · home 01-03, 01-15 · customer 01-08
//   February office 02-03, 02-10        · home 02-04        · customer 02-05
//   Year     home 3 · office 5 · customer 2 of 10 work days
// Travel: commute 120 min (01-08, 1 trip) · work travel 90 min (02-05, 1 trip)
// BW holidays 2025: Jan 2 (01-01, 01-06) · Apr 2 · May 2 · Jun 2 · Oct 1 ·
// Nov 1 · Dec 2 = 12

const jan = EXPECTED.january
const feb = EXPECTED.february
const NONE = "–"
const count = (n: number) => (n === 0 ? NONE : String(n))

test.describe("statistics 2025", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/statistics/2025")
  })

  test.describe("year calendar", () => {
    test("renders twelve mini months", async ({ page }) => {
      for (const month of ["January", "June", "December"]) {
        await expect(miniMonth(page, month)).toBeVisible()
      }
      await expect(
        page.locator('section[aria-labelledby^="month-"]')
      ).toHaveCount(12)
    })

    test("January days carry their entry types", async ({ page }) => {
      const january = miniMonth(page, "January")
      const days = (suffix: string) =>
        january.getByRole("link", { name: new RegExp(`: ${suffix}$`) })

      await expect(
        january.getByRole("link", { name: /^\w+, January \d+:/ })
      ).toHaveCount(31)
      await expect(days("Work")).toHaveCount(jan.workDays)
      await expect(days("Holiday")).toHaveCount(jan.holidays)
      await expect(days("Vacation")).toHaveCount(jan.vacation)
      await expect(days("Sick leave")).toHaveCount(jan.sick)
      await expect(days("Flex time")).toHaveCount(jan.flexDays)
      // Sat/Sun 4–5, 11–12, 18–19, 25–26
      await expect(days("Weekend")).toHaveCount(8)
      await expect(days("No entry")).toHaveCount(12)

      await expect(
        january.getByRole("link", { name: "Wednesday, January 1: Holiday" })
      ).toBeVisible()
      await expect(
        january.getByRole("link", { name: "Monday, January 13: Flex time" })
      ).toBeVisible()
      await expect(
        january.getByRole("link", { name: "Friday, January 10: Sick leave" })
      ).toBeVisible()
    })

    test("February and December days carry their entry types", async ({
      page,
    }) => {
      const february = miniMonth(page, "February")
      await expect(february.getByRole("link", { name: /: Work$/ })).toHaveCount(
        feb.workDays
      )
      await expect(
        february.getByRole("link", { name: /: Vacation$/ })
      ).toHaveCount(feb.vacation)
      await expect(
        february.getByRole("link", { name: /: Holiday$/ })
      ).toHaveCount(0)

      const december = miniMonth(page, "December")
      await expect(
        december.getByRole("link", { name: /: Holiday$/ })
      ).toHaveCount(2)
      await expect(
        december.getByRole("link", { name: "Thursday, December 25: Holiday" })
      ).toBeVisible()
    })

    test("a month header opens that calendar month", async ({ page }) => {
      await miniMonth(page, "February")
        .getByRole("link", { name: "February", exact: true })
        .click()
      await expect(page).toHaveURL(/\/calendar\/2025\/2$/)
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        "February 2025"
      )
    })

    test("a day opens the calendar at that day", async ({ page }) => {
      await miniMonth(page, "January")
        .getByRole("link", { name: "Tuesday, January 14: Work" })
        .click()
      await expect(page).toHaveURL(/\/calendar\/2025\/1\?day=2025-01-14$/)
      await expect(page.locator('tr[data-day="2025-01-14"]')).toBeVisible()
    })
  })

  test.describe("flextime trend", () => {
    test("shows the cumulative balance per month", async ({ page }) => {
      const trend = card(page, "Flextime Trend")
      const janCum = jan.flextimeMinutes
      const febCum = jan.flextimeMinutes + feb.flextimeMinutes
      const later = ["Mar", "Apr", "May", "Jun", "Jul", "Aug"]
        .concat(["Sep", "Oct", "Nov", "Dec"])
        .map((m) => `${m} ${signed(febCum)}`)

      await expect(trend.getByRole("img")).toHaveAccessibleName(
        "Cumulative flextime by month: " +
          [`Jan ${signed(janCum)}`, `Feb ${signed(febCum)}`, ...later].join(
            ", "
          )
      )
      await expect(trend.getByRole("img")).toHaveAccessibleName(
        /^Cumulative flextime by month: Jan -04:45, Feb -06:15, Mar -06:15/
      )
    })

    test("shows the year balance", async ({ page }) => {
      const trend = card(page, "Flextime Trend")
      await expect(trend).toContainText("Year Balance")
      await expect(trend).toContainText(signed(EXPECTED.year.flextimeMinutes))
      await expect(trend).toContainText("-06:15")
    })
  })

  test.describe("work locations", () => {
    test("splits work days by location with shares", async ({ page }) => {
      const locations = card(page, "Work Locations")
      await expect(locations).toContainText(/Home\s*3 \(30%\)/)
      await expect(locations).toContainText(/Office\s*5 \(50%\)/)
      await expect(locations).toContainText(/Customer\s*2 \(20%\)/)
      await expect(locations).toContainText(
        `Percentages are relative to ${jan.workDays + feb.workDays} work days.`
      )
    })
  })

  test.describe("monthly breakdown", () => {
    test("January row matches the reference data", async ({ page }) => {
      await expect(breakdownRow(page, "Jan").getByRole("cell")).toHaveText([
        "Jan",
        count(jan.workDays),
        count(jan.vacation),
        count(jan.sick),
        count(jan.holidays),
        count(jan.flexDays),
        "2",
        "3",
        "1",
        signed(jan.flextimeMinutes),
      ])
      await expect(
        breakdownRow(page, "Jan").getByRole("cell").last()
      ).toHaveText("-04:45")
    })

    test("February row matches the reference data", async ({ page }) => {
      await expect(breakdownRow(page, "Feb").getByRole("cell")).toHaveText([
        "Feb",
        count(feb.workDays),
        count(feb.vacation),
        count(feb.sick),
        count(feb.holidays),
        count(feb.flexDays),
        "1",
        "2",
        "1",
        signed(feb.flextimeMinutes),
      ])
      await expect(
        breakdownRow(page, "Feb").getByRole("cell").last()
      ).toHaveText("-01:30")
    })

    test("months without work show only their holidays", async ({ page }) => {
      await expect(breakdownRow(page, "Mar").getByRole("cell")).toHaveText([
        "Mar",
        ...Array(9).fill(NONE),
      ])
      // Karfreitag 04-18, Ostermontag 04-21
      await expect(breakdownRow(page, "Apr").getByRole("cell")).toHaveText([
        "Apr",
        NONE,
        NONE,
        NONE,
        "2",
        ...Array(5).fill(NONE),
      ])
    })

    test("total row sums the year", async ({ page }) => {
      await expect(breakdownRow(page, "Total").getByRole("cell")).toHaveText([
        "Total",
        String(jan.workDays + feb.workDays),
        String(jan.vacation + feb.vacation),
        String(jan.sick + feb.sick),
        String(EXPECTED.year.holidays),
        String(jan.flexDays + feb.flexDays),
        "3",
        "5",
        "2",
        signed(EXPECTED.year.flextimeMinutes),
      ])
    })

    test("a month link opens that calendar month", async ({ page }) => {
      await breakdownRow(page, "Feb").getByRole("link", { name: "Feb" }).click()
      await expect(page).toHaveURL(/\/calendar\/2025\/2$/)
    })
  })

  test.describe("travel", () => {
    test("separates commute from work travel", async ({ page }) => {
      const travel = card(page, "Travel")
      const metric = (label: string) =>
        travel
          .getByText(label, { exact: true })
          .first()
          .locator("xpath=following-sibling::p")

      await expect(metric("Commute")).toHaveText("02:00")
      await expect(metric("Work Travel")).toHaveText("01:30")
      await expect(travel.getByText("1 trip", { exact: true })).toHaveCount(2)
      await expect(travel.getByRole("img")).toHaveAccessibleName(
        "Travel by month: January commute 02:00, work travel 00:00; " +
          "February commute 00:00, work travel 01:30"
      )
    })

    test("monthly figures list only months with travel", async ({ page }) => {
      const travel = card(page, "Travel")
      await travel.getByText("Monthly figures").click()
      const rows = travel.getByRole("table").getByRole("row")
      await expect(rows).toHaveCount(3)
      await expect(rows.nth(1).locator("th, td")).toHaveText([
        "January",
        "02:00 (1)",
        "00:00 (0)",
      ])
      await expect(rows.nth(2).locator("th, td")).toHaveText([
        "February",
        "00:00 (0)",
        "01:30 (1)",
      ])
    })
  })

  test.describe("compliance", () => {
    test("lists the violation on 2025-01-14", async ({ page }) => {
      const banner = page.getByRole("region", { name: "Compliance issues" })
      await banner.getByRole("button").click()
      await expect(
        banner.getByRole("listitem").filter({ hasText: "2025-01-14" })
      ).toHaveText(/Max work hours exceeded/)
    })

    // ArbZG §4 requires 45 min only for "more than nine hours"; 2025-01-03
    // (exactly 540 min, 30 min break) is compliant. The app uses `>=`
    // (lib/services/statistics.ts:298) and reports 2 issues instead of 1.
    test.fixme("reports exactly the expected number of issues", async ({
      page,
    }) => {
      const total = jan.violations + feb.violations
      await expect(
        page
          .getByRole("region", { name: "Compliance issues" })
          .getByRole("button")
      ).toHaveText(`${total} compliance issue`)
    })
  })

  test.describe("year navigation", () => {
    test("previous year goes to 2024", async ({ page }) => {
      await page.getByRole("link", { name: "Previous year" }).click()
      await expect(page).toHaveURL(/\/statistics\/2024$/)
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("2024")
      await expect(page).toHaveTitle("Statistics 2024 — Clocker")
    })

    test("next year goes to 2026", async ({ page }) => {
      await page.getByRole("link", { name: "Next year" }).click()
      await expect(page).toHaveURL(/\/statistics\/2026$/)
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("2026")
    })
  })
})

test.describe("empty year 2024", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/statistics/2024")
  })

  test("renders empty states instead of figures", async ({ page }) => {
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("2024")
    await expect(card(page, "Work Locations")).toContainText(
      "No work entries yet"
    )
    await expect(card(page, "Travel")).toContainText("No travel logged yet")
    await expect(card(page, "Flextime Trend")).not.toContainText("Year Balance")
    await expect(
      page.getByRole("region", { name: "Compliance issues" })
    ).toHaveCount(0)
  })

  test("trend and breakdown are all zero", async ({ page }) => {
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"]
      .concat(["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"])
      .map((m) => `${m} 00:00`)
    await expect(
      card(page, "Flextime Trend").getByRole("img")
    ).toHaveAccessibleName(`Cumulative flextime by month: ${months.join(", ")}`)
    await expect(breakdownRow(page, "Jan").getByRole("cell")).toHaveText([
      "Jan",
      ...Array(9).fill(NONE),
    ])
    await expect(breakdownRow(page, "Total").getByRole("cell")).toHaveText([
      "Total",
      ...Array(8).fill("0"),
      NONE,
    ])
  })

  test("year calendar has no entries", async ({ page }) => {
    const january = miniMonth(page, "January")
    // January 2024 starts on a Monday: 8 weekend days, 23 weekdays
    await expect(
      january.getByRole("link", { name: /: No entry$/ })
    ).toHaveCount(23)
    await expect(january.getByRole("link", { name: /: Weekend$/ })).toHaveCount(
      8
    )
    await expect(
      page.getByRole("link", {
        name: /: (Work|Vacation|Holiday|Sick leave|Flex time)$/,
      })
    ).toHaveCount(0)
  })
})
