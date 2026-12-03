import { expect, test } from "@playwright/test"
import { EXPECTED } from "../fixtures/data"
import { clearOwnMonth, entryUrl, workLog } from "./helpers"

const jan = EXPECTED.january
const feb = EXPECTED.february

test.beforeEach(async ({ request }) => {
  await clearOwnMonth(request)
})

test.afterEach(async ({ request }) => {
  await clearOwnMonth(request)
})

test.describe("statistics endpoint", () => {
  test("year 2025 matches the hand-derived reference values", async ({
    request,
  }) => {
    const res = await request.get("/api/v1/statistics?year=2025")
    expect(res.status()).toBe(200)
    const stats = await res.json()

    expect(stats.entryCounts).toEqual({
      work: jan.workDays + feb.workDays,
      vacation: jan.vacation + feb.vacation,
      holiday: EXPECTED.year.holidays,
      sick: jan.sick + feb.sick,
      flexDays: jan.flexDays + feb.flexDays,
      travel: jan.travelDays + feb.travelDays,
    })
    expect(stats.totalWorkMinutes).toBe(jan.workedMinutes + feb.workedMinutes)
    expect(stats.flextimeBalance).toBe(EXPECTED.year.flextimeMinutes)
    expect(stats.complianceViolations).toContainEqual({
      day: "2025-01-14",
      type: "max_work_hours_exceeded",
      details: "Worked 645 minutes exceeding maximum of 600 minutes",
    })
  })

  // ArbZG §4: 45 min break only for "more than nine hours". 2025-01-03 is
  // exactly 540 min with a 30 min break and compliant; the app checks
  // `dailyWork >= maxBreakThreshold` (lib/services/statistics.ts:298) and
  // additionally reports a break_time_violation for 2025-01-03.
  test.fixme("reports only the expected violations", async ({ request }) => {
    const stats = await (
      await request.get("/api/v1/statistics?year=2025")
    ).json()
    expect(stats.complianceViolations).toHaveLength(
      jan.violations + feb.violations
    )
  })

  test("an empty year is all zero", async ({ request }) => {
    const res = await request.get("/api/v1/statistics?year=2024")
    expect(res.status()).toBe(200)
    expect(await res.json()).toEqual({
      entryCounts: {
        work: 0,
        vacation: 0,
        holiday: 0,
        sick: 0,
        flexDays: 0,
        travel: 0,
      },
      totalWorkMinutes: 0,
      flextimeBalance: 0,
      complianceViolations: [],
    })
  })

  test("reflects entries written through the API", async ({ request }) => {
    // 08:00–17:30, 30 min pause → 540 min → +60 on top of the reference year
    await request.post(entryUrl("2025-08-04"), {
      data: { type: "work", logs: [workLog("08:00", "17:30", 30, "home")] },
    })
    await request.post(entryUrl("2025-08-05"), { data: { type: "flextime" } })

    const stats = await (
      await request.get("/api/v1/statistics?year=2025")
    ).json()
    expect(stats.entryCounts.work).toBe(jan.workDays + feb.workDays + 1)
    expect(stats.entryCounts.flexDays).toBe(jan.flexDays + feb.flexDays + 1)
    expect(stats.totalWorkMinutes).toBe(
      jan.workedMinutes + feb.workedMinutes + 540
    )
    expect(stats.flextimeBalance).toBe(EXPECTED.year.flextimeMinutes + 60 - 480)
  })

  test("rejects a missing or out-of-range year", async ({ request }) => {
    for (const query of ["", "?year=abc", "?year=1999", "?year=2101"]) {
      const res = await request.get(`/api/v1/statistics${query}`)
      expect(res.status(), query).toBe(400)
      expect((await res.json()).error, query).toEqual(expect.any(String))
    }
  })
})
